package com.printguard.websocket;

import org.springframework.context.annotation.Configuration;
import org.springframework.lang.NonNull;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    @org.springframework.beans.factory.annotation.Value("${printguard.cors.allowed-origins:${CORS_ALLOWED_ORIGINS:http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000}}")
    private String[] allowedOrigins;

    private final SocketAccess access;
    private final DashboardWebSocketHandler dashboardHandler;
    private final PrintJobWebSocketHandler printJobHandler;
    private final ModelGenerationWebSocketHandler modelGenerationHandler;

    public WebSocketConfig(
            SocketAccess access,
            DashboardWebSocketHandler dashboardHandler,
            PrintJobWebSocketHandler printJobHandler,
            ModelGenerationWebSocketHandler modelGenerationHandler) {
        this.access = access;
        this.dashboardHandler = dashboardHandler;
        this.printJobHandler = printJobHandler;
        this.modelGenerationHandler = modelGenerationHandler;
    }

    @Override
    public void registerWebSocketHandlers(@NonNull WebSocketHandlerRegistry registry) {
        registry.addHandler(dashboardHandler, "/ws/dashboard", "/ws/dashboard/")
                .addInterceptors(access).setAllowedOrigins(allowedOrigins);

        registry.addHandler(printJobHandler, "/ws/print-jobs/{jobId}", "/ws/print-jobs/{jobId}/")
                .addInterceptors(access).setAllowedOrigins(allowedOrigins);

        registry.addHandler(modelGenerationHandler, "/ws/generation/{modelId}", "/ws/generation/{modelId}/")
                .addInterceptors(access).setAllowedOrigins(allowedOrigins);
    }
}
