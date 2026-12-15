package com.printguard.jobs;

import com.printguard.BaseIntegrationTest;
import com.printguard.auth.UserEntity;
import com.printguard.auth.UserRepository;
import com.printguard.models.GeneratedModelEntity;
import com.printguard.models.GeneratedModelRepository;
import java.time.OffsetDateTime;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ActiveProfiles("test")
@AutoConfigureMockMvc
class PauseWorkflowIntegrationTest extends BaseIntegrationTest {
    @Autowired PauseWorkflow workflow;
    @Autowired PrintJobRepository jobs;
    @Autowired UserRepository users;
    @Autowired GeneratedModelRepository models;
    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mvc;
    @MockitoBean OctoPrintService printer;

    private UserEntity owner;
    private PrintJobEntity job;

    @BeforeEach
    void createJob() {
        var user = new UserEntity();
        user.setUsername("pause-" + UUID.randomUUID());
        user.setPassword("test-placeholder");
        owner = users.save(user);
        var model = new GeneratedModelEntity();
        model.setUser(owner);
        model.setPrompt("Pause test");
        model = models.save(model);
        job = new PrintJobEntity();
        job.setModel(model);
        job.setStatus("printing");
        job.setGcodePath("gcode/test.gcode");
        job = jobs.save(job);
    }

    @Test
    void concurrentDetectionsSendOneCommandAndPersistOneIncident() throws Exception {
        var entered = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        when(printer.pauseForDefect(any())).thenAnswer(invocation -> {
            entered.countDown();
            assertTrue(release.await(10, TimeUnit.SECONDS));
            return new OctoPrintService.DefectPause(OctoPrintService.DefectPauseState.CONFIRMED, "confirmed");
        });

        try (var executor = Executors.newSingleThreadExecutor()) {
            var first = executor.submit(this::detect);
            try {
                assertTrue(entered.await(10, TimeUnit.SECONDS));
                var duplicate = detect();
                assertEquals("pause_requested", duplicate.action());
                assertFalse(duplicate.publishAlert());
                assertEquals("REQUESTED", workflow.history(job.getId()).getFirst().state());
            } finally {
                release.countDown();
            }
            assertEquals("paused", first.get(10, TimeUnit.SECONDS).action());
        }
        assertFalse(detect().publishAlert());
        verify(printer, times(1)).pauseForDefect(any());
        var history = workflow.history(job.getId());
        assertEquals(1, history.size());
        assertEquals("CONFIRMED", history.getFirst().state());
        assertNotNull(history.getFirst().requestedAt());
        assertNotNull(history.getFirst().resolvedAt());
        assertEquals(0.92, history.getFirst().confidence());
        assertEquals(owner.getId(), history.getFirst().triggeredBy());
        assertEquals("paused", jobs.findById(job.getId()).orElseThrow().getStatus());

        mvc.perform(get("/api/print-jobs/{id}/pause-history", job.getId()).with(user(owner.getUsername())))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].state").value("CONFIRMED"));
        var outsider = new UserEntity();
        outsider.setUsername("outsider-" + UUID.randomUUID());
        outsider.setPassword("test-placeholder");
        users.save(outsider);
        mvc.perform(get("/api/print-jobs/{id}/pause-history", job.getId()).with(user(outsider.getUsername())))
                .andExpect(status().isForbidden());
    }

    @Test
    void lostReplyTriggersReadOnlyReconciliationAndResumeAllowsNewAttempt() {
        when(printer.pauseForDefect(any())).thenReturn(new OctoPrintService.DefectPause(
                OctoPrintService.DefectPauseState.UNCONFIRMED, "pause_response_unavailable"));
        assertEquals("pause_unconfirmed", detect().action());
        assertFalse(detect().publishAlert());
        assertEquals("printing", jobs.findById(job.getId()).orElseThrow().getStatus());
        var attempt = workflow.history(job.getId()).getFirst();
        assertNull(attempt.resolvedAt());
        jdbc.update("UPDATE print_jobs_pause_attempt SET last_checked_at = ? WHERE id = ?",
                OffsetDateTime.now().minusMinutes(1), attempt.id());
        when(printer.checkDefectPause(any())).thenReturn(new OctoPrintService.DefectPause(
                OctoPrintService.DefectPauseState.CONFIRMED, "late_confirmation"));
        workflow.reconcile();
        workflow.reconcile();
        verify(printer, times(1)).pauseForDefect(any());
        verify(printer, times(1)).checkDefectPause(any());
        assertEquals("CONFIRMED", workflow.history(job.getId()).getFirst().state());
        assertEquals("pause_response_unavailable", workflow.history(job.getId()).getFirst().commandOutcome());
        var resumed = jobs.findById(job.getId()).orElseThrow();
        assertEquals("paused", resumed.getStatus());
        resumed.setStatus("printing");
        resumed.beginPauseCycle();
        jobs.save(resumed);
        detect();
        assertEquals(2, workflow.history(job.getId()).size());
        verify(printer, times(2)).pauseForDefect(any());
    }

    @Test
    void disabledAutoPauseRecordsOneAlertWithoutContactingPrinter() {
        job.setAutoPauseEnabled(false);
        jobs.save(job);
        assertEquals("alerted", detect().action());
        assertFalse(detect().publishAlert());
        assertEquals("ALERT_ONLY", workflow.history(job.getId()).getFirst().state());
        verifyNoInteractions(printer);
    }

    @Test
    void manualAlertCannotMarkTheJobPaused() throws Exception {
        mvc.perform(post("/api/error-logs/detection-alert").with(user(owner.getUsername()))
                        .contentType("application/json")
                        .content("{\"print_job_id\":" + job.getId() + "}"))
                .andExpect(status().isCreated());
        assertEquals("printing", jobs.findById(job.getId()).orElseThrow().getStatus());
        verifyNoInteractions(printer);
    }

    private PauseWorkflow.Outcome detect() {
        return workflow.detect(job.getId(), owner.getId(), 0.92, new byte[0]);
    }
}
