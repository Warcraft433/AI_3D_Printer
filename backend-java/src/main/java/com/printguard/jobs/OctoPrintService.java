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
        var req = restClient.get().uri("/api/job");
        if (octoprintApiKey != null && !octoprintApiKey.isBlank()) req.header("X-Api-Key", octoprintApiKey);
        Map<?, ?> status = req.retrieve().body(Map.class);
        return status != null && status.get("job") instanceof Map<?, ?> job
                && job.get("file") instanceof Map<?, ?> file
                && "local".equals(file.get("origin"))
                && filename.equals(file.get("path"))
                && (expectedState == null || expectedState.equalsIgnoreCase(String.valueOf(status.get("state"))));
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
