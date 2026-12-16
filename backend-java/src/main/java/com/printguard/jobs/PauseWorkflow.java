package com.printguard.jobs;

import com.printguard.logs.ErrorLogEntity;
import com.printguard.websocket.WebSocketEventPublisher;
import jakarta.persistence.EntityManager;
import org.springframework.scheduling.annotation.Scheduled;
import com.printguard.logs.ErrorLogRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class PauseWorkflow {
    private final PrintJobRepository jobs;
    private final PauseAttemptRepository attempts;
    private final ErrorLogRepository incidents;
    private final OctoPrintService printer;
    private final TransactionTemplate transaction;
    private final EntityManager entities;
    private final WebSocketEventPublisher events;
    @Value("${printguard.media-dir:media}")
    private String mediaDir;
    @Value("${printguard.pause-reconciliation-enabled:true}")
    private boolean reconciliationEnabled = true;

    public PauseWorkflow(PrintJobRepository jobs, PauseAttemptRepository attempts, ErrorLogRepository incidents,
                         OctoPrintService printer, TransactionTemplate transaction, EntityManager entities,
                         WebSocketEventPublisher events) {
        this.jobs = jobs;
        this.attempts = attempts;
        this.incidents = incidents;
        this.printer = printer;
        this.transaction = transaction;
        this.entities = entities;
        this.events = events;
    }

    public record Outcome(String action, boolean publishAlert, String jobStatus, Long attemptId, String imageUrl) {}
    public record History(Long id, Long triggeredBy, OffsetDateTime detectedAt, OffsetDateTime requestedAt,
                          OffsetDateTime resolvedAt, OffsetDateTime lastCheckedAt, double confidence, String state,
                          String detail, String commandOutcome) {}
    private enum Work { NONE, COMMAND, CHECK }
    private record Claim(Work work, Long attemptId, PrintJobEntity job, Outcome outcome) {}

    public List<History> history(Long jobId) {
        return attempts.findByJobIdOrderByIdDesc(jobId, PageRequest.of(0, 50)).stream().map(attempt ->
                new History(attempt.id, attempt.triggeredBy, attempt.detectedAt, attempt.requestedAt,
                        attempt.resolvedAt, attempt.lastCheckedAt, attempt.confidence, attempt.state.name(),
                        attempt.detail, attempt.commandOutcome)).toList();
    }

    public Outcome detect(Long jobId, Long userId, double confidence, byte[] frame) {
        // Commit the claim before network I/O so competing requests can see it.
        Claim claim = transaction.execute(status -> claim(jobId, userId, confidence, frame));
        if (claim.work() == Work.NONE) return claim.outcome();

        var result = printer.pauseForDefect(claim.job());
        return transaction.execute(status -> finish(jobId, claim, result));
    }

    @Scheduled(fixedDelay = 10000)
    public void reconcile() {
        if (!reconciliationEnabled) return;
        var cutoff = OffsetDateTime.now().minusSeconds(30);
        for (var candidate : attempts.due(List.of(PauseAttempt.State.REQUESTED, PauseAttempt.State.UNCONFIRMED), cutoff, PageRequest.of(0, 10))) {
            Long jobId = candidate.getJobId();
            Claim claim = transaction.execute(status -> claimCheck(jobId, candidate.getId(), cutoff));
            if (claim == null) continue;
            var result = printer.checkDefectPause(claim.job());
            var outcome = transaction.execute(status -> finish(jobId, claim, result));
            if (outcome.publishAlert()) {
                events.publishPrintJobStatus(jobId, outcome.jobStatus(), claim.job().getProgress(),
                        java.util.Map.of(), "Automatic pause status: " + outcome.action());
            }
        }
    }

    private Claim claimCheck(Long jobId, Long attemptId, OffsetDateTime cutoff) {
        var job = lockJob(jobId);
        var attempt = attempts.findById(attemptId).orElse(null);
        if (job == null || attempt == null || !needsCheck(attempt, cutoff)) return null;
        if (jobChanged(attempt, job)) {
            finish(jobId, new Claim(Work.CHECK, attemptId, job, null),
                    new OctoPrintService.DefectPause(OctoPrintService.DefectPauseState.UNCONFIRMED, "job_changed"));
            return null;
        }
        attempt.lastCheckedAt = OffsetDateTime.now();
        return new Claim(Work.CHECK, attemptId, job, null);
    }

    private boolean needsCheck(PauseAttempt attempt, OffsetDateTime cutoff) {
        if (attempt.state != PauseAttempt.State.REQUESTED && attempt.state != PauseAttempt.State.UNCONFIRMED) return false;
        var checked = attempt.lastCheckedAt == null ? attempt.requestedAt : attempt.lastCheckedAt;
        return checked.isBefore(cutoff);
    }

    private PrintJobEntity lockJob(Long id) {
        var job = jobs.lockById(id).orElse(null);
        // The dashboard may already have loaded this job in its request's persistence context.
        if (job != null) entities.refresh(job);
        return job;
    }

    private Claim claim(Long jobId, Long userId, double confidence, byte[] frame) {
        var job = lockJob(jobId);
        if (job == null) {
            return new Claim(Work.NONE, null, null, new Outcome("none", false, "", null, ""));
        }
        var previous = attempts.findFirstByJobIdOrderByIdDesc(jobId).orElse(null);
        if (!"printing".equals(job.getStatus())) {
            return new Claim(Work.NONE, null, job, previous == null
                    ? new Outcome("none", false, job.getStatus(), null, "") : outcome(previous, false, job));
        }
        var now = OffsetDateTime.now();
        boolean autoPause = Boolean.TRUE.equals(job.getAutoPauseEnabled());
        if (previous != null && previous.pauseCycle == job.getPauseCycle()
                && !(previous.state == PauseAttempt.State.ALERT_ONLY && autoPause)) {
            return new Claim(Work.NONE, previous.id, job, outcome(previous, false, job));
        }

        var incident = new ErrorLogEntity();
        incident.setPrintJob(job);
        incident.setErrorType("spaghetti");
        incident.setConfidence(confidence);
        incident.setTimestamp(now);
        incident.setActionTaken(autoPause ? "pause_requested" : "alerted");
        saveSnapshot(incident, frame);
        var attempt = new PauseAttempt();
        attempt.pauseCycle = job.getPauseCycle();
        attempt.job = job;
        attempt.incident = incidents.save(incident);
        attempt.triggeredBy = userId;
        attempt.detectedAt = now;
        attempt.confidence = confidence;
        attempt.gcodePath = job.getGcodePath();
        attempt.state = autoPause ? PauseAttempt.State.REQUESTED : PauseAttempt.State.ALERT_ONLY;
        attempt.detail = autoPause ? "command_requested" : "auto_pause_disabled";
        if (autoPause) attempt.requestedAt = now;
        else attempt.resolvedAt = now;
        attempts.save(attempt);
        return new Claim(autoPause ? Work.COMMAND : Work.NONE, attempt.id, job, outcome(attempt, true, job));
    }

    private Outcome finish(Long jobId, Claim claim, OctoPrintService.DefectPause result) {
        var job = lockJob(jobId);
        var attempt = attempts.findById(claim.attemptId()).orElse(null);
        if (job == null || attempt == null) return new Outcome("none", false, "", null, "");
        if (claim.work() == Work.COMMAND) attempt.commandOutcome = result.detail();
        if (attempt.state != PauseAttempt.State.REQUESTED && attempt.state != PauseAttempt.State.UNCONFIRMED) {
            return outcome(attempt, false, job);
        }
        var previous = attempt.state;
        attempt.state = switch (result.state()) {
            case CONFIRMED -> PauseAttempt.State.CONFIRMED;
            case REJECTED -> PauseAttempt.State.REJECTED;
            case UNCONFIRMED -> PauseAttempt.State.UNCONFIRMED;
        };
        attempt.detail = result.detail();
        var now = OffsetDateTime.now();
        attempt.lastCheckedAt = now;
        if (jobChanged(attempt, job)) {
            attempt.state = PauseAttempt.State.JOB_CHANGED;
            attempt.detail = "job_changed_during_pause";
        }
        if (attempt.state == PauseAttempt.State.CONFIRMED) job.setStatus("paused");
        if (attempt.state != PauseAttempt.State.UNCONFIRMED) attempt.resolvedAt = now;
        var outcome = outcome(attempt, claim.work() == Work.COMMAND || previous != attempt.state, job);
        if (attempt.incident != null) attempt.incident.setActionTaken(outcome.action());
        return outcome;
    }

    private boolean jobChanged(PauseAttempt attempt, PrintJobEntity job) {
        return attempt.pauseCycle != job.getPauseCycle() || !attempt.gcodePath.equals(job.getGcodePath())
                || (!"printing".equals(job.getStatus()) && !"paused".equals(job.getStatus()));
    }

    private void saveSnapshot(ErrorLogEntity incident, byte[] frame) {
        if (frame.length == 0) return;
        String filename = "detections/defect_" + UUID.randomUUID() + ".jpg";
        Path path = Path.of(mediaDir, filename);
        try {
            Files.createDirectories(path.getParent());
            Files.write(path, frame);
            incident.setFrameImage(filename);
        } catch (IOException ex) {
            // Snapshot storage is optional. Preserve the database audit when it is unavailable.
        }
    }

    private Outcome outcome(PauseAttempt attempt, boolean publish, PrintJobEntity job) {
        String action = switch (attempt.state) {
            case REQUESTED -> "pause_requested";
            case ALERT_ONLY -> "alerted";
            case REJECTED, JOB_CHANGED -> "pause_failed";
            case UNCONFIRMED -> "pause_unconfirmed";
            case CONFIRMED -> "paused";
        };
        String image = attempt.incident == null ? null : attempt.incident.getFrameImage();
        return new Outcome(action, publish, job.getStatus(), attempt.id, image == null ? "" : "/media/" + image);
    }
}
