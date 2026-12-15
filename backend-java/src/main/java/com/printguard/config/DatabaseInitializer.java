package com.printguard.config;

import com.printguard.auth.PasswordService;
import com.printguard.auth.UserEntity;
import com.printguard.auth.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public record DatabaseInitializer(UserRepository users, PasswordService passwords,
        @Value("${PRINTGUARD_BOOTSTRAP_PASSWORD:}") String initialPassword) implements CommandLineRunner {
    @Override
    public void run(String... args) {
        if (initialPassword.isBlank() || users.count() != 0) return;
        if (initialPassword.length() < 16) {
            throw new IllegalArgumentException("Use at least 16 characters for the initial admin password");
        }
        var admin = new UserEntity();
        admin.setUsername("admin");
        admin.setPassword(passwords.encode(initialPassword));
        admin.setIsSuperuser(true);
        admin.setIsStaff(true);
        users.save(admin);
    }

    @Override
    public String toString() {
        return "DatabaseInitializer";
    }
}
