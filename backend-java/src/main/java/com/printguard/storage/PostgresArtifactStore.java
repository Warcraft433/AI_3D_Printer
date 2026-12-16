package com.printguard.storage;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;

@Service
@Profile("render")
public class PostgresArtifactStore {
    private static final int MAX_FILE_BYTES = 4 * 1024 * 1024;
    private static final long MAX_USER_BYTES = 24L * 1024 * 1024;
    private static final long MAX_TOTAL_BYTES = 256L * 1024 * 1024;

    private final JdbcTemplate jdbc;

    public PostgresArtifactStore(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public void save(long userId, String path, byte[] content) throws IOException {
        if (content.length == 0 || content.length > MAX_FILE_BYTES) {
            throw new IOException("Generated files must be between 1 byte and 4 MiB on the free hosting profile.");
        }
        jdbc.execute("LOCK TABLE printguard_artifact IN SHARE ROW EXCLUSIVE MODE");
        boolean hasCapacity = Boolean.TRUE.equals(jdbc.queryForObject("""
            SELECT COALESCE(SUM(octet_length(content)) FILTER (WHERE user_id = ?), 0) + ? <= ?
               AND COALESCE(SUM(octet_length(content)), 0) + ? <= ?
            FROM printguard_artifact WHERE path <> ?
            """, Boolean.class, userId, content.length, MAX_USER_BYTES, content.length, MAX_TOTAL_BYTES, path));
        if (!hasCapacity) throw new IOException("Storage limit reached. Delete unused models or clear finished jobs and retry.");
        jdbc.update("""
            INSERT INTO printguard_artifact(path, user_id, content) VALUES (?, ?, ?)
            ON CONFLICT (path) DO UPDATE SET content = EXCLUDED.content
            WHERE printguard_artifact.user_id = EXCLUDED.user_id
            """, path, userId, content);
    }

    public byte[] load(long userId, String path) {
        return jdbc.query("SELECT content FROM printguard_artifact WHERE user_id = ? AND path = ?",
                rows -> rows.next() ? rows.getBytes(1) : null, userId, path);
    }

    public void delete(long userId, String path) {
        jdbc.update("DELETE FROM printguard_artifact WHERE user_id = ? AND path = ?", userId, path);
    }
}
