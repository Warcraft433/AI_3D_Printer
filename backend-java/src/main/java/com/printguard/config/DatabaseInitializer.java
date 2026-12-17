package com.printguard.config;

import com.printguard.auth.PasswordService;
import com.printguard.auth.UserEntity;
import com.printguard.auth.UserRepository;
import com.printguard.models.GeneratedModelEntity;
import com.printguard.models.GeneratedModelRepository;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public record DatabaseInitializer(UserRepository users, PasswordService passwords,
        GeneratedModelRepository models, @Value("${printguard.media-dir}") Path mediaDir,
        @Value("${PRINTGUARD_BOOTSTRAP_PASSWORD:}") String initialPassword) implements CommandLineRunner {
    @Override
    public void run(String... args) throws IOException {
        boolean demo = initialPassword.isBlank();
        UserEntity admin = users.findByUsername("admin").orElseGet(() -> {
            if (!demo && initialPassword.length() < 16) {
                throw new IllegalArgumentException("Use at least 16 characters for the initial admin password");
            }
            var user = new UserEntity();
            user.setUsername("admin");
            user.setPassword(passwords.encode(demo ? "admin123" : initialPassword));
            // Only a privately bootstrapped administrator can access other users' models.
            user.setIsSuperuser(!demo);
            user.setIsStaff(!demo);
            return users.save(user);
        });
        if (!demo || !passwords.matches("admin123", admin.getPassword())) return;

        String file = "demo-cube-" + admin.getId() + ".obj";
        Files.createDirectories(mediaDir);
        if (Files.notExists(mediaDir.resolve(file))) {
            Files.writeString(mediaDir.resolve(file), """
                    v 0 0 0
                    v 20 0 0
                    v 20 20 0
                    v 0 20 0
                    v 0 0 20
                    v 20 0 20
                    v 20 20 20
                    v 0 20 20
                    f 4 3 2 1
                    f 5 6 7 8
                    f 1 2 6 5
                    f 2 3 7 6
                    f 3 4 8 7
                    f 4 1 5 8
                    """);
        }
        if (!models.existsByUserIdAndFilePath(admin.getId(), file)) {
            var cube = new GeneratedModelEntity();
            cube.setUser(admin);
            cube.setPrompt("Demo: 20 mm calibration cube");
            cube.setFilePath(file);
            cube.setStatus("ready");
            models.save(cube);
        }
    }

    @Override
    public String toString() {
        return "DatabaseInitializer";
    }
}
