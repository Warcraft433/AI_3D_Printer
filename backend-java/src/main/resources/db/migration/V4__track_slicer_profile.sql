ALTER TABLE print_jobs_printjob
    ADD COLUMN IF NOT EXISTS printer_profile_verified BOOLEAN NOT NULL DEFAULT FALSE;
