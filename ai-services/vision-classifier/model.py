"""
Vision classifier using EfficientNet-B0.

In production: fine-tuned on a labelled dataset of UK wildlife images.
For MVP: uses ImageNet pre-trained weights with a species mapping layer.
Run train.py with real labelled images to produce a fine-tuned model.
"""

from pathlib import Path
from PIL import Image
import torch
import torch.nn.functional as F

MODEL_PATH = Path(__file__).parent / "model" / "efficientnet_wildwatch.pt"

# ── UK wildlife species the model recognises ─────────────────────────────────
# Maps output class index → (common name, scientific name, protected)
#
# Protected = True if the species is listed under:
#   Schedule 1, Wildlife & Countryside Act 1981 (birds)
#   Schedule 5, Wildlife & Countryside Act 1981 (animals)
#   EU Habitats Directive Annex IV (European Protected Species)

SPECIES = [
    # idx  common name              scientific name             protected
    (0,   "Red Kite",              "Milvus milvus",            True),
    (1,   "Peregrine Falcon",      "Falco peregrinus",         True),
    (2,   "Osprey",                "Pandion haliaetus",        True),
    (3,   "Golden Eagle",          "Aquila chrysaetos",        True),
    (4,   "White-tailed Eagle",    "Haliaeetus albicilla",     True),
    (5,   "Barn Owl",              "Tyto alba",                True),
    (6,   "Tawny Owl",             "Strix aluco",              False),
    (7,   "Kestrel",               "Falco tinnunculus",        False),
    (8,   "Sparrowhawk",           "Accipiter nisus",          False),
    (9,   "Common Buzzard",        "Buteo buteo",              False),
    (10,  "Eurasian Otter",        "Lutra lutra",              True),
    (11,  "European Badger",       "Meles meles",              False),
    (12,  "Red Fox",               "Vulpes vulpes",            False),
    (13,  "Roe Deer",              "Capreolus capreolus",      False),
    (14,  "Fallow Deer",           "Dama dama",                False),
    (15,  "Red Squirrel",          "Sciurus vulgaris",         False),
    (16,  "Hedgehog",              "Erinaceus europaeus",      False),
    (17,  "Hazel Dormouse",        "Muscardinus avellanarius", True),
    (18,  "Water Vole",            "Arvicola amphibius",       False),
    (19,  "Pipistrelle Bat",       "Pipistrellus pipistrellus",True),
    (20,  "Mute Swan",             "Cygnus olor",              False),
    (21,  "Grey Heron",            "Ardea cinerea",            False),
    (22,  "Kingfisher",            "Alcedo atthis",            False),
    (23,  "Great Crested Newt",    "Triturus cristatus",       True),
    (24,  "Unknown Species",       "Unknown",                  False),
]

NUM_CLASSES = len(SPECIES)
SPECIES_BY_IDX = {s[0]: {"name": s[1], "scientific": s[2], "protected": s[3]} for s in SPECIES}

# ── Image preprocessing (matches EfficientNet-B0 training) ───────────────────
from torchvision import transforms

PREPROCESS = transforms.Compose([
    transforms.Resize(256),
    transforms.CenterCrop(224),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225]),
])

# ── Model state ───────────────────────────────────────────────────────────────
_model = None
_model_loaded = False


def load_model() -> bool:
    global _model, _model_loaded

    if MODEL_PATH.exists():
        try:
            from torchvision.models import efficientnet_b0
            import torch.nn as nn

            base = efficientnet_b0(weights=None)
            # Replace classifier head to match our NUM_CLASSES
            in_features = base.classifier[1].in_features
            base.classifier[1] = nn.Linear(in_features, NUM_CLASSES)

            state = torch.load(str(MODEL_PATH), map_location="cpu")
            base.load_state_dict(state)
            base.eval()

            _model = base
            _model_loaded = True
            print(f"Fine-tuned vision model loaded from {MODEL_PATH}")
            return True

        except Exception as e:
            print(f"Could not load fine-tuned model ({e}) — using ImageNet fallback")

    # ── ImageNet fallback ─────────────────────────────────────────────────────
    # Pre-trained EfficientNet with heuristic species mapping.
    # Confidence is intentionally reduced to signal this is a fallback result.
    try:
        from torchvision.models import efficientnet_b0, EfficientNet_B0_Weights
        _model = efficientnet_b0(weights=EfficientNet_B0_Weights.IMAGENET1K_V1)
        _model.eval()
        _model_loaded = False  # Signals: ImageNet weights, not fine-tuned
        print("Using pre-trained EfficientNet-B0 (ImageNet) — run train.py to fine-tune")
        return False
    except Exception as e:
        print(f"Could not load any vision model: {e}")
        return False


def classify_image(image_path: str) -> dict:
    """
    Returns:
        { species, scientific_name, confidence, protected }
    """
    if _model is None:
        return _fallback_result("Vision model not loaded")

    try:
        img = Image.open(image_path).convert("RGB")
    except Exception as e:
        return _fallback_result(f"Could not open image: {e}")

    try:
        tensor = PREPROCESS(img).unsqueeze(0)  # (1, 3, 224, 224)

        with torch.no_grad():
            logits = _model(tensor)
            probs  = F.softmax(logits, dim=1)[0]

        if _model_loaded:
            # Fine-tuned model — direct class prediction
            idx        = int(torch.argmax(probs).item())
            confidence = float(probs[idx].item())
            species    = SPECIES_BY_IDX.get(idx, SPECIES_BY_IDX[24])
        else:
            # ImageNet fallback — map top predictions to wildlife heuristically
            idx, confidence, species = _imagenet_heuristic(probs)

        return {
            "species":         species["name"],
            "scientific_name": species["scientific"],
            "confidence":      round(confidence, 4),
            "protected":       species["protected"],
        }

    except Exception as e:
        return _fallback_result(f"Inference error: {e}")


# ── ImageNet heuristic mapping ────────────────────────────────────────────────
# ImageNet class index ranges for broad animal categories:
#   14–25   : birds of prey / raptors
#   80–100  : owls, herons, ducks, swans
#   281–294 : cats/felids (skip)
#   270–280 : foxes, wolves
#   340–350 : deer
#   362     : badger
#   367     : marmot-like (proxy for vole/dormouse)

_IMAGENET_MAP = [
    (range(14, 26),   10, 0.55),   # raptors  → Osprey proxy (protected)
    (range(80, 101),  20, 0.52),   # waterfowl → Mute Swan
    (range(270, 280), 12, 0.50),   # canid    → Red Fox
    (range(340, 351), 13, 0.50),   # deer     → Roe Deer
    ([362],           11, 0.54),   # badger   → European Badger
]

def _imagenet_heuristic(probs: torch.Tensor) -> tuple[int, float, dict]:
    top5_idx = torch.topk(probs, 5).indices.tolist()
    for idx in top5_idx:
        for ranges, species_idx, conf_cap in _IMAGENET_MAP:
            if idx in ranges:
                confidence = min(float(probs[idx].item()), conf_cap)
                return species_idx, confidence, SPECIES_BY_IDX[species_idx]
    # No match — return Unknown with low confidence
    return 24, 0.30, SPECIES_BY_IDX[24]


def _fallback_result(reason: str) -> dict:
    print(f"Vision fallback: {reason}")
    return {
        "species":         "Unknown Species",
        "scientific_name": "Unknown",
        "confidence":      0.0,
        "protected":       False,
    }
