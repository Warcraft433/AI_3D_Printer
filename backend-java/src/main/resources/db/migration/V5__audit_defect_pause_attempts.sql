ALTER TABLE print_jobs_printjob ADD COLUMN pause_cycle BIGINT NOT NULL DEFAULT 0;

CREATE TABLE print_jobs_pause_attempt (
    id BIGSERIAL PRIMARY KEY,
    job_id BIGINT NOT NULL REFERENCES print_jobs_printjob(id) ON DELETE CASCADE,
    incident_id BIGINT UNIQUE REFERENCES error_logs_errorlog(id) ON DELETE SET NULL,
    pause_cycle BIGINT NOT NULL,
    triggered_by BIGINT NOT NULL,
    detected_at TIMESTAMP WITH TIME ZONE NOT NULL,
    requested_at TIMESTAMP WITH TIME ZONE,
    resolved_at TIMESTAMP WITH TIME ZONE,
    last_checked_at TIMESTAMP WITH TIME ZONE,
    confidence DOUBLE PRECISION NOT NULL,
    state VARCHAR(20) NOT NULL,
    detail VARCHAR(60) NOT NULL,
    command_outcome VARCHAR(60),
    gcode_path VARCHAR(500) NOT NULL
);

CREATE INDEX idx_pause_attempt_job ON print_jobs_pause_attempt (job_id, id DESC);
ALTER TABLE print_jobs_pause_attempt ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE print_jobs_pause_attempt FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE print_jobs_pause_attempt_id_seq FROM PUBLIC, anon, authenticated;
