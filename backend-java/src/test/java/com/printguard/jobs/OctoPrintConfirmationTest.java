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
        server.createContext("/api/", exchange -> {
            String body = switch (exchange.getRequestURI().getPath()) {
                case "/api/version" -> "{\"server\":\"1.0\"}";
                case "/api/printer" -> "{\"state\":{\"flags\":{\"paused\":" + paused.get() + "}}}";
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
            var pending = service.sendJobCommand("pause", "pause");
            assertTrue(pending.success());
            assertFalse(pending.hardwareConfirmed());
            paused.set(true);
            assertTrue(service.sendJobCommand("pause", "pause").hardwareConfirmed());
        } finally {
            server.stop(0);
        }
    }
}
