from pathlib import Path

MODEL_DIR = Path(__file__).parent / "model"
LABELS = ["URGENT", "HIGH", "STANDARD"]

# ── Keyword sets for rule-based fallback ──────────────────────────────────────
# Used when no fine-tuned model is present. Ordered most-to-least severe.

URGENT_KEYWORDS = [
    "dying", "about to die", "critical condition", "barely breathing",
    "not breathing", "unconscious", "convulsing", "seizing",
    "bleeding heavily", "severe bleeding", "blood everywhere",
    "hit by car", "hit by vehicle", "struck by", "road traffic",
    "trapped in snare", "caught in trap", "caught in net", "entangled wire",
    "shot", "poisoned", "electrocuted", "drowning", "submerged",
    "being attacked", "under attack", "actively harmed",
    "cannot move at all", "completely unable to move",
    "neck broken", "spine broken", "skull",
]

HIGH_KEYWORDS = [
    "injured", "wounded", "broken wing", "broken leg", "broken limb",
    "limping badly", "wing drooping", "unable to fly",
    "in distress", "clearly distressed", "suffering",
    "oil covered", "covered in oil", "covered in tar",
    "entangled", "caught in", "snare nearby", "trap found",
    "illegal", "poaching", "poacher", "wildlife crime",
    "nest disturbed", "eggs destroyed", "young abandoned",
    "habitat destruction", "trees felled", "burrow destroyed",
    "protected species", "schedule 1", "european protected",
    "osprey", "peregrine", "red kite", "golden eagle", "white-tailed eagle",
    "merlin", "hobby", "barn owl", "stone curlew", "dotterel",
    "otter", "badger baiting", "great crested newt", "dormouse",
    "water vole", "wildcat", "bat roost",
]

# ── Rule-based classifier (fallback) ─────────────────────────────────────────
def keyword_classify(text: str) -> tuple[str, float]:
    text_lower = text.lower()
    for kw in URGENT_KEYWORDS:
        if kw in text_lower:
            return "URGENT", 0.81
    for kw in HIGH_KEYWORDS:
        if kw in text_lower:
            return "HIGH", 0.74
    return "STANDARD", 0.69

# ── Fine-tuned model (loaded on startup if ./model/ exists) ───────────────────
_pipeline = None

def load_model() -> bool:
    global _pipeline
    if not MODEL_DIR.exists():
        print("No fine-tuned model found — keyword fallback active (run train.py to fine-tune)")
        return False
    try:
        from transformers import pipeline as hf_pipeline
        _pipeline = hf_pipeline(
            "text-classification",
            model=str(MODEL_DIR),
            tokenizer=str(MODEL_DIR),
            device=-1,  # CPU
        )
        print(f"Fine-tuned BERT model loaded from {MODEL_DIR}")
        return True
    except Exception as e:
        print(f"Could not load fine-tuned model ({e}) — keyword fallback active")
        return False

def classify(text: str) -> dict:
    if _pipeline is not None:
        try:
            result = _pipeline(text, truncation=True, max_length=512)[0]
            raw_label = result["label"].upper()
            # transformers returns LABEL_0/1/2 unless id2label is set in config
            if raw_label.startswith("LABEL_"):
                label = LABELS[int(raw_label.split("_")[1])]
            else:
                label = raw_label
            return {"label": label, "confidence": round(result["score"], 4)}
        except Exception as e:
            print(f"Model inference error ({e}) — falling back to keywords")

    label, confidence = keyword_classify(text)
    return {"label": label, "confidence": confidence}
