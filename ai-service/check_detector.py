"""Smoke test real inference. A successful prediction does not establish accuracy."""
from pathlib import Path

from fastapi.testclient import TestClient

from app import app


def main():
    samples = sorted((Path(__file__).resolve().parents[1] / "video-generator/assets").glob("defect_*.jpg"))
    if not samples:
        raise RuntimeError("No sample frames available")
    client = TestClient(app)
    for sample in samples:
        result = client.post("/api/inference/detect-frame",
                             files={"file": (sample.name, sample.read_bytes(), "image/jpeg")})
        result.raise_for_status()
        detections = result.json()["detections"]
        print(sample.name, "potential defects", sum(d["isPotentialSpaghetti"] for d in detections))
    if not client.get("/health").json()["inference_ready"]:
        raise RuntimeError("Inference health did not recover")


if __name__ == "__main__":
    main()
