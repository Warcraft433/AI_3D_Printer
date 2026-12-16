# PrintGuard AI — AI-Enhanced 3D Printing Platform 🚀

[![CI/CD Pipeline](https://github.com/Warcraft433/AI_3D_Printer/actions/workflows/ci.yml/badge.svg)](https://github.com/Warcraft433/AI_3D_Printer/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Frontend](https://img.shields.io/badge/Frontend-React_18_%2B_Vite-61dafb.svg)](https://react.dev/)
[![Backend](https://img.shields.io/badge/Backend-Spring_Boot_3.5-6db33f.svg)](https://spring.io/projects/spring-boot)
[![AI/ML](https://img.shields.io/badge/AI-FastAPI_%2B_YOLOv8-00ffff.svg)](https://ultralytics.com/)
[![Slicing](https://img.shields.io/badge/Slicing-PrusaSlicer_CLI-ea580c.svg)](https://www.prusa3d.com/prusaslicer/)
[![Swagger API Docs](https://img.shields.io/badge/Swagger-OpenAPI_3.0-85ea2d.svg)](http://localhost:8080/swagger-ui.html)

**PrintGuard AI** is an 3D printing application combining **procedural & AI 3D model generation**, automated **G-code slicing**, direct hardware control, and real-time **computer vision defect detection** (spaghetti failure detection) to safeguard 3D print jobs.

---

## ✨ Enterprise Features

- 👁️ **Real-Time Defect Detection**: YOLOv8 computer vision model running inference over browser webcam feeds to detect print failure (spaghetti error) and trigger emergency pauses.
- ♟️ **Parametric & Procedural 3D CAD**: Integrated procedural geometry generator for watertight, manifold 3D meshes (e.g. Staunton chess collection).
- 🛠️ **Native PrusaSlicer Integration**: Headless CLI G-code slicing directly from STL/OBJ with real-time progress reporting.
- 🛡️ **Fault Tolerance & Resilience (Resilience4j)**: Integrated `@CircuitBreaker`, `@Retry`, and `@RateLimiter` guarding AI inference bridge and external slicing processes with graceful fallbacks.
- ⚡ **Asynchronous Event-Driven Architecture**: Non-blocking `ModelUploadedEvent` processing using Spring `@Async` custom thread pools with real-time WebSocket job telemetry (`/ws/jobs`).
- 🚀 **High-Performance Caching (Spring Data Redis)**: Distributed Redis cache with TTL-based eviction policies and seamless in-memory fallback for dashboard metrics, model metadata, and user preferences.
- 📖 **Interactive OpenAPI 3.0 Portal**: Self-documenting Swagger UI ([http://localhost:8080/swagger-ui.html](http://localhost:8080/swagger-ui.html)) with interactive JWT Bearer authorization schemes.
- 🔒 **Enterprise Security & Token Rotation**: Stateless JWT + Argon2 password hashing, Refresh Token Family Rotation with automatic reuse-theft detection, and OAuth2 client readiness.
- 🧪 **Production-Grade Testcontainers**: Ephemeral PostgreSQL container integration tests verifying Flyway database schema, migrations, and repository constraints.
- 📊 **Interactive 3D Visualizer & G-code Previewer**: Three.js / React Three Fiber layer-by-layer G-code inspection in the browser.
- 🕹️ **Printer Control & Telemetry**: OctoPrint API integration and direct browser-to-printer Web Serial API (`navigator.serial`) USB terminal.
- 🔄 **Continuous Integration (GitHub Actions)**: Automated multi-job CI pipeline verifying Java 21, Python Pytest, and Docker Compose builds.

---

## 🏗️ System Architecture

```mermaid
graph TD
    User((User Browser)) -->|Web UI :5173| Frontend[React 18 + Vite Dashboard]
    Frontend -->|REST API Proxy| Backend[Java Spring Boot :8080]
    Frontend -->|WebSockets| Backend
    Frontend -.->|Web Serial API| PhysicalPrinter[3D Printer via USB]
    Frontend -.->|Live Webcam| BrowserCam[Camera Feed]

    Backend -->|PostgreSQL / H2| DB[(Database: Supabase / Local H2)]
    Backend -->|Private S3 API| Storage[(Supabase Storage / Local File)]
    Backend -->|CLI Subprocess| Slicer[PrusaSlicer CLI 2.9.6]
    Backend -->|HTTP REST| AI[FastAPI Python Microservice :8001]

    AI -->|Ultralytics| YOLO[YOLOv8 Nano Model: best.pt]
    AI -->|Trimesh & NumPy| CAD[Procedural CAD Engine]
```

---

## 🚀 Quick Start (Local Showcase)

The project includes a 1-click launcher that frees ports, boots all 3 services, synchronizes health checks, and opens your browser:

### 1. Prerequisites
- **Node.js**: v20+ and npm
- **Java JDK**: 21+ and Apache Maven 3.9+
- **Python**: 3.11+ with a compatible PyTorch build

From the repository root on Windows, prepare the local dependencies once.

```powershell
py -3.11 -m venv venv
.\venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt httpx pytest
npm --prefix frontend ci
```

Install PrusaSlicer separately. Set `SLICER_PATH` to the console executable if it is outside PATH. For automatic start, set `SLICER_CONFIG` to a trusted exported PrusaSlicer INI and `SLICER_PROFILE` to its exact printer settings ID. PrintGuard compares that ID against the generated file. Review the settings for the actual printer before starting. Older jobs must be sliced again. Use the same absolute `MEDIA_DIR` for the backend and AI service. Set `OCTOPRINT_URL` and `OCTOPRINT_API_KEY` for OctoPrint. A failed or unconfirmed pause requires checking the printer directly. USB-only connections do not receive server-side OctoPrint pauses.

For Docker Compose, set unique `SPRING_DATASOURCE_PASSWORD`, `PRINTGUARD_JWT_SECRET` (at least 64 random characters), and `AI_SERVICE_API_KEY` values outside source control. Run `docker compose up --build`. In Compose, place the exported INI under `./data` and use its container path, for example `SLICER_CONFIG=/app/data/printer.ini`. A fresh Compose database gets the role names needed by Flyway V2. Existing volumes need those roles provisioned separately. Never run the bootstrap SQL on a managed Supabase instance.

To publish a portfolio demo on a Linux server, follow the [HTTPS deployment guide](docs/portfolio-demo.md).

The repository also provides a browser-only portfolio demo with simulated print jobs, a G-code layer preview, and an interactive pause history. For Vercel, import the repository with `frontend` as the root directory. The included `vercel.json` selects the sample-data build. To preview it locally, run `npm run dev -- --mode demo` from `frontend` after installing its dependencies.

### 2. Start Everything with One Click
Double-click:
```cmd
run_showcase.bat
```
*(or run `.\run_showcase.bat` in Command Prompt / PowerShell)*

Once synchronized, your browser will open to:
* **Web UI (Frontend):** [http://localhost:5173](http://localhost:5173)
* **Interactive Swagger UI:** [http://localhost:8080/swagger-ui.html](http://localhost:8080/swagger-ui.html)
* **Spring Boot API Health:** [http://localhost:8080/api/health](http://localhost:8080/api/health)
* **AI Microservice Health:** [http://127.0.0.1:8001/api/inference/health](http://127.0.0.1:8001/api/inference/health)

### 3. First login

Register a new account. For an initial administrator, set `PRINTGUARD_BOOTSTRAP_PASSWORD` to a unique value of at least 16 characters before starting with an empty user table. Remove it after first use. Startup preserves existing accounts. Change any old demo passwords before deployment.

### 4. Stopping Services
Press **`[Q]`** in the showcase terminal window, or double-click:
```cmd
stop_showcase.bat
```

---

## 📁 Repository Structure

```text
AI_3D_Printer/
├── README.md                          # Master project documentation
├── .env                               # Local secrets & database configuration (protected)
├── .env.example                       # Verified template with environment placeholders
├── docker-compose.yml                 # Multi-container orchestration
├── run_showcase.bat                   # 1-Click Windows showcase launcher
├── stop_showcase.bat                  # 1-Click shutdown & port cleaner
│
├── frontend/                          # React 18 + Vite + TailwindCSS Web Application
│   ├── src/
│   │   ├── components/                # Glassmorphism UI, 3D viewers, webcam monitor
│   │   ├── context/                   # Auth, Generation, and Web Serial printer contexts
│   │   ├── pages/                     # Dashboard, AI Monitoring, G-code preview, etc.
│   │   └── services/api.js            # Axios & WebSocket client
│   └── package.json
│
├── backend-java/                      # Spring Boot 3.5.6 REST & WebSocket API
│   ├── pom.xml                        # Maven dependencies & build configuration
│   ├── Dockerfile                     # Multi-stage production container
│   ├── src/main/java/com/printguard/  # Controllers, services, JPA repositories, security
│   ├── src/main/resources/            # Application profiles (local, supabase, prod), Flyway SQL
│   └── src/test/                      # 75 passing unit & integration tests
│
├── ai-service/                        # Python FastAPI YOLOv8 Microservice
│   ├── app.py                         # Defect inference & procedural model API
│   ├── requirements.txt               # FastAPI, Uvicorn, Ultralytics, OpenCV
│   ├── test_ai_service.py             # AI service unit tests
│   ├── Dockerfile
│   └── geometry/                      # Procedural 3D CAD generator (Trimesh / NumPy)
│
├── ai-model/                          # Machine Learning Model Weights
│   ├── best.pt                        # Active YOLOv8 nano defect detection weights
│   └── detect_test.py                 # Standalone YOLO inference verification
│
├── tools/                             # Host Executables
│   └── PrusaSlicer/                   # Extracted PrusaSlicer 2.9.6 CLI
│
├── media/                             # Local uploaded models, STL/OBJ files, and sliced G-code
│
├── scripts/                           # Operational Scripts
│   ├── development/                   # run_showcase.ps1, stop_showcase.ps1
│   ├── migration/                     # Schema and RLS database migration scripts
│   └── testing/                       # CAD and syntax validation scripts
│
├── docs/                              # Structured Documentation
│   ├── architecture/                  # System design, data flow, PostgreSQL/RLS specs
│   ├── api/                           # Endpoint specifications
│   ├── development/                   # Setup, training, and troubleshooting guides
│   └── reports/                       # Technical audit reports and prompt logs
│
├── tests/                             # System-level Integration Tests
│
└── legacy/                            # Preserved Historical Implementations
    ├── README.md                      # Legacy documentation & migration notes
    ├── backend-django/                # Original Django prototype and db.sqlite3
    ├── pi/                            # Deprecated Raspberry Pi scripts
    └── migration/                     # Data migration snapshots
```

---

## 🛠️ Testing & Quality Assurance

On a disposable local stack, run `python tests/e2e_test.py` with requests and websockets 14+ installed. It creates two users and one model, verifies WebSocket access, slices a knight and downloads the resulting G-code. It sends no printer commands.

All services include automated test suites:

- **Backend (Java)**:
  ```powershell
  cd backend-java
  .\mvnw.cmd test
  ```
  *(Unit and integration tests covering JWT/Argon2 auth, token family rotation, Resilience4j circuit breakers, async events, Redis caching, OpenAPI specs, and Testcontainers)*

- **AI Microservice (Python)**:
  ```powershell
  cd ai-service
  python -m pytest test_ai_service.py -v
  python check_detector.py
  ```
  The unit tests use stand-ins for neural generation. The detector smoke test requires real weights and a working PyTorch runtime. It checks inference availability. Measure accuracy separately on labeled prints before relying on alerts. An HTTP 200 from health alone is insufficient. Check `inference_ready`.

- **Frontend (React)**:
  ```powershell
  cd frontend
  npm test
  npm run build
  ```
  *(Production bundle builds with 0 errors)*

---

## 📄 License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.
## Automatic pause history

Open **Print Queue → Automatic pause history** on a job to see detection confidence and timestamps for detection, pause request, and resolution. The backend provides the 50 most recent incidents at the owner/admin-only `GET /api/print-jobs/{id}/pause-history` endpoint.

The Java backend locks the job row while creating a pause attempt and commits the record before calling OctoPrint. Concurrent frames for the same print cycle reuse that record. OctoPrint must report that the same G-code file is paused before the backend changes the job status. If the pause response times out, the attempt stays unconfirmed and a scheduled worker checks the printer's state without resending the command. Starting or resuming a print through PrintGuard begins a new cycle.

In an interview, explain why the database lock ends before the network call and why a timeout leaves an uncertain outcome. The integration tests exercise concurrent detections, timeout reconciliation, and access to the history endpoint.
