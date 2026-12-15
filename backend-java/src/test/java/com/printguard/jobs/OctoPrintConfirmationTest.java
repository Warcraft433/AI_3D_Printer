package com.printguard.jobs;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class OctoPrintConfirmationTest {
    @Test
    void acceptedCommandNeedsStateConfirmation() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var paused = new AtomicBoolean();
        var upload = new java.util.concurrent.atomic.AtomicReference<>("");
        server.createContext("/api/", exchange -> {
            String body = switch (exchange.getRequestURI().getPath()) {
                case "/api/files/local" -> {
                    upload.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
                    yield "{}";
                }
                case "/api/job" -> "{\"job\":{\"file\":{\"origin\":\"local\",\"path\":\"part.gcode\"}},\"state\":\""
                        + (paused.get() ? "Paused" : "Printing") + "\"}";
                case "/api/version" -> "{\"server\":\"1.0\"}";
                case "/api/printer" -> "{\"state\":{\"flags\":{\"ready\":true,\"paused\":" + paused.get() + "}}}";
                default -> "{}";
            };
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, bytes.length);
            try (var out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        server.start();
        try {
            var service = new OctoPrintService("http://127.0.0.1:" + server.getAddress().getPort(), "");
            byte[] content = "; test job".getBytes(StandardCharsets.UTF_8);
            assertTrue(service.startFile("part.gcode", content).hardwareConfirmed());
            assertTrue(upload.get().contains("part.gcode"));
            assertTrue(upload.get().contains("; test job"));
            assertFalse(service.startFile("other.gcode", content).hardwareConfirmed());
            var job = new PrintJobEntity();
            job.setGcodePath("gcode/other.gcode");
            assertFalse(service.sendJobCommand(job, "pause", "pause").success());
            job.setGcodePath("gcode/part.gcode");
            var pending = service.sendJobCommand(job, "pause", "pause");
            assertTrue(pending.success());
            assertFalse(pending.hardwareConfirmed());
            paused.set(true);
            assertTrue(service.sendJobCommand(job, "pause", "pause").hardwareConfirmed());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void timedOutHttpResponseIsReconciledWithoutRepeatingPause() throws Exception {
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        var pool = java.util.concurrent.Executors.newCachedThreadPool();
        var finishResponse = new java.util.concurrent.CountDownLatch(1);
        server.setExecutor(pool);
        var pauseRequests = new java.util.concurrent.atomic.AtomicInteger();
        var paused = new AtomicBoolean();
        server.createContext("/api/", exchange -> {
            if ("POST".equals(exchange.getRequestMethod())) {
                pauseRequests.incrementAndGet();
                paused.set(true);
                try {
                    finishResponse.await();
                } catch (InterruptedException ex) {
                    Thread.currentThread().interrupt();
                } finally {
                    exchange.close();
                }
                return;
            }
            String body = "/api/version".equals(exchange.getRequestURI().getPath()) ? "{\"server\":\"1.0\"}"
                    : "{\"job\":{\"file\":{\"origin\":\"local\",\"path\":\"part.gcode\"}},\"state\":\""
                        + (paused.get() ? "Paused" : "Printing") + "\"}";
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, bytes.length);
            try (var out = exchange.getResponseBody()) {
                out.write(bytes);
            }
        });
        server.start();
        try {
            var service = new OctoPrintService("http://127.0.0.1:" + server.getAddress().getPort(), "");
            var job = new PrintJobEntity();
            job.setGcodePath("gcode/part.gcode");
            var result = service.pauseForDefect(job);
            assertEquals(OctoPrintService.DefectPauseState.CONFIRMED, result.state());
            assertEquals("confirmed_after_lost_response", result.detail());
            assertEquals(1, pauseRequests.get());
        } finally {
            finishResponse.countDown();
            server.stop(0);
            pool.shutdownNow();
        }
    }
}
