# PrintGuard AI | AI-Enhanced 3D Printing System

[**Live Demo**](https://warcraft433.github.io/AI_3D_Printer/)

This B.Tech final-year project combines 3D model preparation, G-code slicing and visual defect monitoring. It addresses a common source of wasted filament and machine time when a failed print continues unattended.

## Try the prototype

Open **AI Monitoring**, select **Simulate a defect**, then open **Print Queue**. The sample job changes to **paused**, and the watchdog log records the detection.

The GitHub Pages demo uses sample models, simulated detections and simulated printer responses. Live camera inference and physical printer control require a separately configured installation.

## Architecture

| Component | Responsibility |
| --- | --- |
| React and Vite | Model previews, print queue and monitoring dashboard |
| Java 21 and Spring Boot | REST APIs, WebSocket updates, job ownership and pause history |
| Python and FastAPI | Model generation and YOLOv8 detection of tangled filament |
| PrusaSlicer CLI | Conversion of STL and OBJ models into G-code |
| PostgreSQL and Flyway | Persistent job records and versioned database migrations |

The backend records one pause attempt per print cycle. If OctoPrint times out, a worker checks the printer state before marking the job paused. This avoids repeating commands when several frames show the same defect.

## Run locally on Windows

Install Java 21, Maven 3.9+, Node.js 20+ and Python 3.11 with compatible PyTorch support. Install PrusaSlicer for slicing. Run these commands from the repository root.

```powershell
py -3.11 -m venv venv
.\venv\Scripts\python.exe -m pip install -r ai-service/requirements.txt httpx pytest
npm --prefix frontend ci
.\run_showcase.bat
```

The launcher frees the service ports and starts the stack. Open http://localhost:5173 and register a local account. See [configuration and printer setup](docs/development/local-setup.md) before connecting hardware.

## Tests and documentation

Run `npm test` in `frontend/`, `.\mvnw.cmd test` in `backend-java/` and `python -m pytest test_ai_service.py` in `ai-service/` with the virtual environment active.

[Project structure](docs/architecture/PROJECT_STRUCTURE.md) | [Verification guide](docs/reports/README.md) | [Deployment](docs/portfolio-demo.md) | [Project reference](docs/reference/PROJECT_MASTER_DOCUMENTATION.pdf) | [MIT license](LICENSE)
