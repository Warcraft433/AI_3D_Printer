-- Bootstrap only isolated, fresh PostgreSQL instances before Supabase-compatible Flyway V2.
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE ROLE postgres NOLOGIN;
