package com.printguard.jobs;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;
import java.nio.file.Path;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.util.LinkedMultiValueMap;

@Service
public class OctoPrintService {
    private final String octoprintUrl;
    private final String octoprintApiKey;
    private final RestClient restClient;

    public record CommandResult(
        boolean success,
        boolean hardwareConfirmed,
        String limitationNote,
        String error
    ) {}

    public OctoPrintService(
            @Value("${printguard.octoprint-url:http://127.0.0.1:5000}") String octoprintUrl,
            @Value("${printguard.octoprint-api-key:}") String octoprintApiKey) {
        this.octoprintUrl = octoprintUrl;
        this.octoprintApiKey = octoprintApiKey;
        var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(3000);
        this.restClient = RestClient.builder().requestFactory(factory).baseUrl(octoprintUrl).build();
    }

    public String getOctoprintUrl() {
        return octoprintUrl;
    }

    public boolean isConnected() {
        try {
            var req = restClient.get().uri("/api/version");
            if (octoprintApiKey != null && !octoprintApiKey.isBlank()) {
                req.header("X-Api-Key", octoprintApiKey);
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> version = req.retrieve().body(Map.class);
            return version != null && (version.containsKey("server") || version.containsKey("api"));
        } catch (Exception e) {
            return false;
        }
    }

    public Map<String, Object> probe() {
        try {
            var req = restClient.get().uri("/api/version");
            if (octoprintApiKey != null && !octoprintApiKey.isBlank()) {
                req.header("X-Api-Key", octoprintApiKey);
            }
            @SuppressWarnings("unchecked")
            Map<String, Object> version = req.retrieve().body(Map.class);
            if (version != null && (version.containsKey("server") || version.containsKey("api"))) {
                var printerReq = restClient.get().uri("/api/printer");
                if (octoprintApiKey != null && !octoprintApiKey.isBlank()) {
                    printerReq.header("X-Api-Key", octoprintApiKey);
                }
                @SuppressWarnings("unchecked")
                Map<String, Object> printerData = printerReq.retrieve().body(Map.class);

                String text = String.valueOf(version.getOrDefault("text", ""));
                boolean isVirtual = text.toLowerCase().contains("mock") || text.toLowerCase().contains("virtual");

                return Map.of(
                    "online", true,
                    "simulated", isVirtual,
                    "data", printerData != null ? printerData : Map.of(),
                    "version", version
                );
            }
        } catch (Exception ignored) {}
        return Map.of("online", false, "simulated", true);
    }

    public boolean isPaused() {
        var status = probe();
        return Boolean.FALSE.equals(status.get("simulated"))
                && status.get("data") instanceof Map<?, ?> data
                && data.get("state") instanceof Map<?, ?> state
                && state.get("flags") instanceof Map<?, ?> flags
                && Boolean.TRUE.equals(flags.get("paused"));
    }

    private boolean matchesJob(String filename, String expectedState) {
        String state = matchedJobState(filename);
        return state != null && (expectedState == null || expectedState.equalsIgnoreCase(state));
    }

    private String matchedJobState(String filename) {
        var req = restClient.get().uri("/api/job");
        if (octoprintApiKey != null && !octoprintApiKey.isBlank()) req.header("X-Api-Key", octoprintApiKey);
        Map<?, ?> status = req.retrieve().body(Map.class);
        if (status != null && status.get("job") instanceof Map<?, ?> job
                && job.get("file") instanceof Map<?, ?> file
                && "local".equals(file.get("origin")) && filename.equals(file.get("path"))
                && status.get("state") instanceof String state) {
            return state;
        }
        return null;
    }

    public synchronized CommandResult startFile(String filename, byte[] content) {
        if (content.length == 0 || !filename.matches("[a-zA-Z0-9_-]+[.]gcode")) {
            return new CommandResult(false, false, "Check the sliced file.", "Invalid G-code file");
        }
        try {
            var status = probe();
            if (!Boolean.FALSE.equals(status.get("simulated"))
                    || !(status.get("data") instanceof Map<?, ?> data)
                    || !(data.get("state") instanceof Map<?, ?> state)
                    || !(state.get("flags") instanceof Map<?, ?> flags)
                    || !Boolean.TRUE.equals(flags.get("ready"))) {
                return new CommandResult(false, false, "Check printer status.", "Printer is not ready");
            }
            var body = new LinkedMultiValueMap<String, Object>();
            body.add("file", new ByteArrayResource(content) {
                @Override public String getFilename() { return filename; }
            });
            body.add("select", "true");
            body.add("print", "true");
            var request = restClient.post().uri("/api/files/local").contentType(MediaType.MULTIPART_FORM_DATA);
            if (octoprintApiKey != null && !octoprintApiKey.isBlank()) request.header("X-Api-Key", octoprintApiKey);
            request.body(body).retrieve().toBodilessEntity();
            if (matchesJob(filename, "Printing")) return new CommandResult(true, true, "", null);
        } catch (Exception ignored) {
            // Do not retry an upload that may have started a job.
        }
        return new CommandResult(false, false, "Check OctoPrint before retrying.", "Print start unconfirmed");
    }

    enum DefectPauseState { CONFIRMED, REJECTED, UNCONFIRMED }
    record DefectPause(DefectPauseState state, String detail) {}

    synchronized DefectPause pauseForDefect(PrintJobEntity job) {
        if (job.getGcodePath().isBlank()) return new DefectPause(DefectPauseState.REJECTED, "job_file_missing");
        String filename = Path.of(job.getGcodePath()).getFileName().toString();
        try {
            if (!isPhysicalPrinter()) return new DefectPause(DefectPauseState.REJECTED, "printer_unavailable");
            String state = matchedJobState(filename);
            if ("Paused".equalsIgnoreCase(state)) return new DefectPause(DefectPauseState.CONFIRMED, "already_paused");
            if (!"Printing".equalsIgnoreCase(state)) return new DefectPause(DefectPauseState.REJECTED, "job_not_printing");
        } catch (org.springframework.web.client.RestClientException ex) {
            return new DefectPause(DefectPauseState.REJECTED, "preflight_unavailable");
        }

        var request = restClient.post().uri("/api/job").contentType(MediaType.APPLICATION_JSON);
        if (octoprintApiKey != null && !octoprintApiKey.isBlank()) request.header("X-Api-Key", octoprintApiKey);
        try {
            request.body(Map.of("command", "pause", "action", "pause")).retrieve().toBodilessEntity();
        } catch (org.springframework.web.client.HttpClientErrorException ex) {
            if (ex.getStatusCode().value() != 408) {
                return new DefectPause(DefectPauseState.REJECTED, "octoprint_rejected_pause");
            }
            return afterLostResponse(job);
        } catch (org.springframework.web.client.RestClientException ex) {
            return afterLostResponse(job);
        }

        return checkDefectPause(job);
    }

    private DefectPause afterLostResponse(PrintJobEntity job) {
        // A timed out POST may have reached the printer. Verify without resending it.
        var observed = checkDefectPause(job);
        return observed.state() == DefectPauseState.CONFIRMED
                ? new DefectPause(DefectPauseState.CONFIRMED, "confirmed_after_lost_response")
                : new DefectPause(DefectPauseState.UNCONFIRMED, "pause_response_unavailable");
    }

    DefectPause checkDefectPause(PrintJobEntity job) {
        try {
            if (isPhysicalPrinter() && matchesJob(Path.of(job.getGcodePath()).getFileName().toString(), "Paused")) {
                return new DefectPause(DefectPauseState.CONFIRMED, "octoprint_confirmed_pause");
            }
            return new DefectPause(DefectPauseState.UNCONFIRMED, "pause_not_observed");
        } catch (org.springframework.web.client.RestClientException ex) {
            return new DefectPause(DefectPauseState.UNCONFIRMED, "confirmation_unavailable");
        }
    }

    private boolean isPhysicalPrinter() {
        var request = restClient.get().uri("/api/version");
        if (octoprintApiKey != null && !octoprintApiKey.isBlank()) request.header("X-Api-Key", octoprintApiKey);
        Map<?, ?> version = request.retrieve().body(Map.class);
        if (version == null || (!version.containsKey("server") && !version.containsKey("api"))) return false;
        String name = String.valueOf(version.get("text")).toLowerCase(java.util.Locale.ROOT);
        return !name.contains("mock") && !name.contains("virtual");
    }

    public synchronized CommandResult sendJobCommand(PrintJobEntity job, String command, String action) {
        if (!isConnected()) {
            return new CommandResult(
                false,
                false,
                "Physical printer / OctoPrint is offline at " + octoprintUrl + ". Real hardware printer operations cannot be executed.",
                "Printer offline"
            );
        }

        try {
            String filename = Path.of(job.getGcodePath()).getFileName().toString();
            if (filename.isBlank() || !matchesJob(filename, null)) {
                return new CommandResult(false, false, "Check the selected file.", "Different OctoPrint job");
            }
            Map<String, Object> payload = action != null
                    ? Map.of("command", command, "action", action)
                    : Map.of("command", command);

            var req = restClient.post()
                    .uri("/api/job")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload);
            if (octoprintApiKey != null && !octoprintApiKey.isBlank()) {
                req.header("X-Api-Key", octoprintApiKey);
            }
            ResponseEntity<Void> res = req.retrieve().toBodilessEntity();
            if (res.getStatusCode().is2xxSuccessful()) {
                if ("pause".equals(command) && "pause".equals(action) && (!isPaused() || !matchesJob(filename, "Paused"))) {
                    return new CommandResult(true, false, "Check the printer directly.",
                            "Pause requested but unconfirmed");
                }
                if ("resume".equals(action) && !matchesJob(filename, "Printing")) {
                    return new CommandResult(true, false, "Check the printer.", "Resume unconfirmed");
                }
                return new CommandResult(true, true, "", null);
            } else {
                return new CommandResult(
                    false,
                    false,
                    "OctoPrint rejected command: HTTP " + res.getStatusCode(),
                    "Printer rejected command"
                );
            }
        } catch (Exception e) {
            return new CommandResult(
                false,
                false,
                "Failed to send command to OctoPrint at " + octoprintUrl + ": " + e.getMessage(),
                e.getMessage()
            );
        }
    }
}
