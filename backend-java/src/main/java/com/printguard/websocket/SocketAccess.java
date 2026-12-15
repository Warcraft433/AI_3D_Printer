package com.printguard.websocket;

import com.printguard.auth.SecurityUtils;
import com.printguard.auth.UserEntity;
import com.printguard.jobs.PrintJobRepository;
import com.printguard.models.GeneratedModelRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import java.util.Map;

@Component
public record SocketAccess(SecurityUtils security, PrintJobRepository jobs, GeneratedModelRepository models)
        implements HandshakeInterceptor {
    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                   WebSocketHandler handler, Map<String, Object> attributes) {
        UserEntity user = security.requireCurrentUser();
        boolean admin = security.isAdmin(user);
        String[] path = request.getURI().getPath().split("/");
        if (path.length == 4) {
            Long owner = null;
            try {
                long id = Long.parseLong(path[3]);
                owner = switch (path[2]) {
                    case "print-jobs" -> jobs.findById(id).map(job -> job.getModel().getUser().getId()).orElse(null);
                    case "generation" -> models.findById(id).map(model -> model.getUser().getId()).orElse(null);
                    default -> null;
                };
            } catch (NumberFormatException ignored) {
                // Reject invalid and inaccessible subscriptions identically.
            }
            if (owner == null || (!admin && !owner.equals(user.getId()))) {
                response.setStatusCode(HttpStatus.FORBIDDEN);
                return false;
            }
        } else if (path.length != 3 || !"dashboard".equals(path[2])) {
            response.setStatusCode(HttpStatus.FORBIDDEN);
            return false;
        }
        attributes.put("userId", user.getId());
        attributes.put("admin", admin);
        return true;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                               WebSocketHandler handler, Exception exception) {}
}
