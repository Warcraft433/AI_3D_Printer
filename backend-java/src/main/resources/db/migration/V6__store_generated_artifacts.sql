CREATE TABLE printguard_artifact (
    path VARCHAR(500) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES auth_user(id) ON DELETE CASCADE,
    content BYTEA NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 4194304)
);

CREATE INDEX printguard_artifact_user_idx ON printguard_artifact(user_id);
REVOKE ALL ON TABLE printguard_artifact FROM PUBLIC, anon, authenticated;
