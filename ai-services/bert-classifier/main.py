"""
WildWatch BERT Text Classifier — port 8001

POST /classify   { "text": "...", "incident_id": "INC-2026-XXXXX" }
GET  /health
"""

import sqlite3
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv

from model import classify, load_model

load_dotenv()

app = FastAPI(title="WildWatch BERT Text Classifier", version="1.0.0")

# Path to gateway DB for ai_logs — relative to this file
_GATEWAY_DB = os.getenv(
    "GATEWAY_DB_PATH",
    str(Path(__file__).parent / "../../gateway/database/wildwatch.db")
)


# ── Models ────────────────────────────────────────────────────────────────────

class ClassifyRequest(BaseModel):
    text: str
    incident_id: str

class ClassifyResponse(BaseModel):
    incident_id: str
    label: str          # URGENT | HIGH | STANDARD
    confidence: float


# ── Startup ───────────────────────────────────────────────────────────────────

@app.on_event("startup")
async def startup():
    load_model()


# ── Routes ────────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "bert-classifier", "port": 8001}


@app.post("/classify", response_model=ClassifyResponse)
def classify_text(req: ClassifyRequest):
    if not req.text or not req.text.strip():
        raise HTTPException(status_code=400, detail="text is required")

    result = classify(req.text.strip())

    _log_to_ai_logs(
        incident_id=req.incident_id,
        input_text=req.text.strip(),
        output=result["label"],
        confidence=result["confidence"],
    )

    return ClassifyResponse(
        incident_id=req.incident_id,
        label=result["label"],
        confidence=result["confidence"],
    )


# ── Logging ───────────────────────────────────────────────────────────────────

def _log_to_ai_logs(incident_id: str, input_text: str, output: str, confidence: float):
    """Write AI decision to gateway's ai_logs table for audit trail."""
    try:
        db_path = Path(_GATEWAY_DB).resolve()
        conn = sqlite3.connect(str(db_path))
        conn.execute(
            """
            INSERT INTO ai_logs (incident_id, model_used, input_text, output, confidence)
            VALUES (?, ?, ?, ?, ?)
            """,
            (incident_id, "bert-wildwatch-v1", input_text[:500], output, confidence),
        )
        conn.commit()
        conn.close()
    except Exception as e:
        # Log failure is non-fatal — classification result still returned
        print(f"ai_logs write failed for {incident_id}: {e}")
