# Local configuration

Install PrusaSlicer separately. Set `SLICER_PATH` to the console executable if it is outside PATH. For automatic start, set `SLICER_CONFIG` to a trusted exported PrusaSlicer INI and `SLICER_PROFILE` to its exact printer settings ID. PrintGuard compares that ID against the generated file. Review the settings for the actual printer before starting. Older jobs must be sliced again. Use the same absolute `MEDIA_DIR` for the backend and AI service. Set `OCTOPRINT_URL` and `OCTOPRINT_API_KEY` for OctoPrint. A failed or unconfirmed pause requires checking the printer directly. USB-only connections do not receive server-side OctoPrint pauses.

For Docker Compose, set unique `SPRING_DATASOURCE_PASSWORD`, `PRINTGUARD_JWT_SECRET` (at least 64 random characters), and `AI_SERVICE_API_KEY` values outside source control. Run `docker compose up --build`. In Compose, place the exported INI under `./data` and use its container path, for example `SLICER_CONFIG=/app/data/printer.ini`. A fresh Compose database gets the role names needed by Flyway V2. Existing volumes need those roles provisioned separately. Never run the bootstrap SQL on a managed Supabase instance.

To publish a portfolio demo on a Linux server, follow the [HTTPS deployment guide](docs/portfolio-demo.md).

## First login

Register a new account. For an initial administrator, set `PRINTGUARD_BOOTSTRAP_PASSWORD` to a unique value of at least 16 characters before starting with an empty user table. Remove it after first use. Startup preserves existing accounts. Change any old demo passwords before deployment.

Run **stop_showcase.bat** to stop the local services.

## Automatic pause history

Open **Print Queue → Automatic pause history** on a job to see detection confidence and timestamps for detection, pause request, and resolution. The backend provides the 50 most recent incidents at the owner/admin-only `GET /api/print-jobs/{id}/pause-history` endpoint.

The Java backend locks the job row while creating a pause attempt and commits the record before calling OctoPrint. Concurrent frames for the same print cycle reuse that record. OctoPrint must report that the same G-code file is paused before the backend changes the job status. If the pause response times out, the attempt stays unconfirmed and a scheduled worker checks the printer's state without resending the command. Starting or resuming a print through PrintGuard begins a new cycle.
