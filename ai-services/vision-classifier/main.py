"""
WildWatch Vision Classifier — port 8002

POST /classify   { "image_path": "/abs/path/to/image.jpg", "incident_id": "INC-..." }
GET  /health
"""

import sqlite3
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv

from model import classify_image, load_model

load_dotenv()

app = FastAPI(title="WildWatch Vision Classifier", version="1.0.0")

_GATEWAY_DB = os.getenv(
    "GATEWAY_DB_PATH",
    str(Path(__file__).parent / "../../gateway/database/wildwatch.db")
)

_UPLOADS_DIR = os.getenv(
    "UPLOADS_DIR",
    str(Path(__file__).parent / "../../gateway/uploads")
)


# ── Models ────────────────────────────────────────────────────────────────────

class ClassifyRequest(BaseModel):
    image_path: str   # filename only (e.g. "1234-uuid.jpg") or absolute path
    incident_id: str

class ClassifyResponse(BaseModel):
    incident_id:     str
    species:         str
    scientific_name: str
    confidence:      float
    protected:       bool


# ── Startup ───────────────────────────────────────────────────────────────────

@app.on_event("startup")
async def startup():
    load_model()


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "vision-classifier", "port": 8002}


@app.post("/classify", response_model=ClassifyResponse)
def classify_vision(req: ClassifyRequest):
    if not req.image_path:
        raise HTTPException(status_code=400, detail="image_path is required")

    # Resolve full path — accept either filename or absolute path
    image_path = Path(req.image_path)
    if not image_path.is_absolute():
        image_path = Path(_UPLOADS_DIR) / image_path

    if not image_path.exists():
        raise HTTPException(status_code=404, detail=f"Image not found: {image_path}")

    result = classify_image(str(image_path))

    _log_to_ai_logs(
        incident_id=req.incident_id,
        input_text=str(image_path.name),
        output=result["species"],
        confidence=result["confidence"],
    )

    return ClassifyResponse(
        incident_id=req.incident_id,
        **result,
    )


# ── Logging ───────────────────────────────────────────────────────────────────

def _log_to_ai_logs(incident_id: str, input_text: str, output: str, confidence: float):
    try:
        db_path = Path(_GATEWAY_DB).resolve()
        conn = sqlite3.connect(str(db_path))
        conn.execute(
            """
            INSERT INTO ai_logs (incident_id, model_used, input_text, output, confidence)
            VALUES (?, ?, ?, ?, ?)
            """,
            (incident_id, "efficientnet-wildwatch-v1", input_text, output, confidence),
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"ai_logs write failed for {incident_id}: {e}")
