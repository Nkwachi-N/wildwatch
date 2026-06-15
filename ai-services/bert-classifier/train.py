"""
Fine-tune bert-base-uncased for wildlife incident urgency classification.

Labels:
  0 = URGENT   — life-threatening, requires immediate response
  1 = HIGH     — serious injury or protected species concern
  2 = STANDARD — routine sighting or minor issue

Usage:
  python3 train.py

Outputs a fine-tuned model to ./model/ which main.py loads automatically.
Expected training time: ~10 minutes on CPU.
"""

import json
import random
import os
from pathlib import Path

# ── Synthetic training data ───────────────────────────────────────────────────

ANIMALS        = ["fox", "badger", "deer", "hedgehog", "swan", "barn owl", "rabbit",
                   "red squirrel", "roe deer", "grey heron", "tawny owl", "kestrel",
                   "wood pigeon", "mallard", "moorhen", "pheasant", "jay", "magpie"]

VEHICLES       = ["car", "lorry", "van", "motorcycle", "bus", "tractor", "HGV"]
ROADS          = ["the A40", "a dual carriageway", "a country lane", "the B4632",
                  "a main road", "a bypass", "the high street"]
TRAPS          = ["a snare", "a wire fence", "netting", "a drain", "a storm drain",
                  "fishing line", "barbed wire", "a plastic bag"]
URGENT_STATES  = ["barely breathing", "bleeding heavily", "convulsing", "unconscious",
                  "unable to move", "in critical condition", "making no movement"]
HIGH_STATES    = ["limping badly", "unable to fly", "clearly distressed",
                  "with a drooping wing", "with a visibly broken leg",
                  "covered in oil", "entangled in netting"]
LOCATIONS      = ["near the park", "by the canal", "in my garden", "on the footpath",
                  "beside the reservoir", "in a field", "near the woodland edge",
                  "at the roadside", "behind the supermarket"]

PROTECTED_BIRDS   = ["osprey", "peregrine falcon", "red kite", "golden eagle",
                      "white-tailed eagle", "merlin", "barn owl", "stone curlew",
                      "hobby", "dotterel"]
PROTECTED_MAMMALS = ["otter", "dormouse", "great crested newt", "water vole",
                     "European wildcat", "pipistrelle bat", "noctule bat"]

def rand(lst): return random.choice(lst)


def generate_urgent() -> list[dict]:
    examples = []

    # Vehicle strikes
    for _ in range(40):
        a, v, r, s = rand(ANIMALS), rand(VEHICLES), rand(ROADS), rand(URGENT_STATES)
        examples.append(f"Found a {a} that has been hit by a {v} on {r}. It is {s}.")
        examples.append(f"A {a} was struck by a {v} on {r}. Animal is {s} — needs help immediately.")
        examples.append(f"Road traffic incident involving a {a} on {r}. The animal is {s}.")

    # Trapped animals
    for _ in range(30):
        a, t, s = rand(ANIMALS), rand(TRAPS), rand(URGENT_STATES)
        examples.append(f"A {a} is trapped in {t} and is {s}. Please send help urgently.")
        examples.append(f"Found a {a} caught in {t}. It is {s} and cannot free itself.")

    # Poisoning / shooting
    for _ in range(20):
        a = rand(ANIMALS)
        examples += [
            f"I believe this {a} has been deliberately poisoned. It is {rand(URGENT_STATES)}.",
            f"Found a {a} that appears to have been shot. It is {rand(URGENT_STATES)} on the ground.",
            f"A {a} is convulsing near what looks like a bait station. Possible poisoning.",
        ]

    # Drowning / suffocation
    for _ in range(15):
        a = rand(ANIMALS)
        examples += [
            f"A {a} has fallen into a storm drain and is drowning. It cannot get out.",
            f"There is a {a} submerged in a flooded ditch {rand(LOCATIONS)}. Still alive.",
        ]

    # Active harm
    for _ in range(15):
        a = rand(ANIMALS)
        examples += [
            f"Someone is actively harming a {a} {rand(LOCATIONS)}. This is happening right now.",
            f"A {a} is being attacked by a dog and the owner is not intervening. Animal {rand(URGENT_STATES)}.",
        ]

    return [{"text": t, "label": 0} for t in examples]


def generate_high() -> list[dict]:
    examples = []

    # Injured but stable
    for _ in range(40):
        a, s, l = rand(ANIMALS), rand(HIGH_STATES), rand(LOCATIONS)
        examples.append(f"Found a {a} {s} {l}. It is alive but needs attention.")
        examples.append(f"There is a {a} {s} {l}. It has been there for several hours.")
        examples.append(f"A {a} appears to be {s.replace('with a ', '')} {l}. Please advise.")

    # Protected birds sighted with concern
    for _ in range(30):
        b, l = rand(PROTECTED_BIRDS), rand(LOCATIONS)
        examples += [
            f"I can see a {b} {l} that appears to be injured and unable to fly.",
            f"A {b} has been on the ground {l} for hours and won't move. I think it's hurt.",
            f"Found what I believe is a {b} with a damaged wing {l}.",
        ]

    # Protected mammals
    for _ in range(25):
        m, l = rand(PROTECTED_MAMMALS), rand(LOCATIONS)
        examples += [
            f"There is an injured {m} {l}. It seems to be in pain.",
            f"A {m} has been spotted {l} behaving unusually — appears to be unwell.",
            f"Found a {m} that cannot walk properly {l}. Wing/limb injury suspected.",
        ]

    # Wildlife crime / illegal activity
    for _ in range(25):
        a = rand(ANIMALS)
        examples += [
            f"I found a snare {rand(LOCATIONS)} that has a {a} caught in it. The animal is still alive.",
            f"Suspected illegal trapping of {a}s {rand(LOCATIONS)}. Found several cage traps.",
            f"Evidence of badger baiting {rand(LOCATIONS)} — disturbed sett and blood present.",
            f"Someone has deliberately destroyed a protected species nest {rand(LOCATIONS)}.",
        ]

    # Habitat destruction
    for _ in range(20):
        examples += [
            f"Contractors have destroyed what appears to be a bat roost during demolition {rand(LOCATIONS)}.",
            f"Trees containing active bird nests are being felled {rand(LOCATIONS)} right now.",
            f"A protected species habitat has been destroyed by heavy machinery {rand(LOCATIONS)}.",
            f"Illegal dumping has contaminated a water vole habitat {rand(LOCATIONS)}.",
        ]

    return [{"text": t, "label": 1} for t in examples]


def generate_standard() -> list[dict]:
    examples = []

    # Routine sightings
    for _ in range(40):
        a, l = rand(ANIMALS), rand(LOCATIONS)
        examples += [
            f"Just spotted a healthy {a} {l}. It seems fine, just wanted to report it.",
            f"Saw a {a} {l} this morning. It appeared healthy and moved off normally.",
            f"There is a {a} visiting my garden regularly. It looks perfectly healthy.",
        ]

    # Already deceased
    for _ in range(30):
        a, l = rand(ANIMALS), rand(LOCATIONS)
        examples += [
            f"Found a dead {a} {l}. It appears to have been there for a few days.",
            f"There is a deceased {a} {l}. No signs of injury — possibly natural causes.",
            f"A {a} has died {l}. It was old and had been unwell for some time.",
        ]

    # Unusual but non-urgent behaviour
    for _ in range(30):
        a, l = rand(ANIMALS), rand(LOCATIONS)
        examples += [
            f"A {a} has been sitting in the same spot {l} for a few hours. Possibly just resting.",
            f"Noticed a {a} behaving slightly unusually {l} but it moved away when I approached.",
            f"A young {a} appears lost {l}. It looks healthy — possibly recently left by mother.",
        ]

    # Requests for information
    for _ in range(20):
        a = rand(ANIMALS)
        examples += [
            f"I keep seeing a {a} in my garden at night. Is this normal behaviour for the area?",
            f"A {a} has been visiting my pond. Should I be concerned or is this typical?",
            f"Not sure if this needs reporting — I found what might be {a} droppings {rand(LOCATIONS)}.",
        ]

    # Nuisance / minor
    for _ in range(20):
        a, l = rand(ANIMALS), rand(LOCATIONS)
        examples += [
            f"A {a} has been getting into my bins {l}. No injury involved — just looking for advice.",
            f"There is a {a} that keeps returning to my property {l}. It seems healthy.",
        ]

    return [{"text": t, "label": 2} for t in examples]


def build_dataset() -> list[dict]:
    random.seed(42)
    data = generate_urgent() + generate_high() + generate_standard()
    random.shuffle(data)
    print(f"Generated {len(data)} training examples")
    label_counts = {0: 0, 1: 0, 2: 0}
    for d in data:
        label_counts[d["label"]] += 1
    print(f"  URGENT={label_counts[0]}  HIGH={label_counts[1]}  STANDARD={label_counts[2]}")
    return data


# ── Fine-tuning ───────────────────────────────────────────────────────────────

def train():
    try:
        import torch
        from transformers import (
            AutoTokenizer,
            AutoModelForSequenceClassification,
            TrainingArguments,
            Trainer,
        )
        from sklearn.model_selection import train_test_split
        import numpy as np
    except ImportError as e:
        print(f"Missing dependency: {e}")
        print("Run: pip install transformers torch scikit-learn")
        return

    MODEL_NAME = "bert-base-uncased"
    OUTPUT_DIR = Path(__file__).parent / "model"
    LABEL_NAMES = ["URGENT", "HIGH", "STANDARD"]

    print(f"Loading tokenizer: {MODEL_NAME}")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)

    data = build_dataset()
    texts  = [d["text"]  for d in data]
    labels = [d["label"] for d in data]

    train_texts, val_texts, train_labels, val_labels = train_test_split(
        texts, labels, test_size=0.15, random_state=42, stratify=labels
    )
    print(f"Train: {len(train_texts)}  Val: {len(val_texts)}")

    # ── Tokenise ──────────────────────────────────────────────────────────────
    train_enc = tokenizer(train_texts, truncation=True, padding=True, max_length=256)
    val_enc   = tokenizer(val_texts,   truncation=True, padding=True, max_length=256)

    class IncidentDataset(torch.utils.data.Dataset):
        def __init__(self, encodings, labels):
            self.encodings = encodings
            self.labels    = labels
        def __len__(self):
            return len(self.labels)
        def __getitem__(self, idx):
            item = {k: torch.tensor(v[idx]) for k, v in self.encodings.items()}
            item["labels"] = torch.tensor(self.labels[idx])
            return item

    train_dataset = IncidentDataset(train_enc, train_labels)
    val_dataset   = IncidentDataset(val_enc,   val_labels)

    # ── Model ─────────────────────────────────────────────────────────────────
    id2label = {i: l for i, l in enumerate(LABEL_NAMES)}
    label2id = {l: i for i, l in enumerate(LABEL_NAMES)}

    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=3,
        id2label=id2label,
        label2id=label2id,
    )

    # ── Training args ─────────────────────────────────────────────────────────
    args = TrainingArguments(
        output_dir=str(OUTPUT_DIR),
        num_train_epochs=4,
        per_device_train_batch_size=16,
        per_device_eval_batch_size=32,
        warmup_steps=50,
        weight_decay=0.01,
        logging_dir=str(OUTPUT_DIR / "logs"),
        logging_steps=20,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        report_to="none",
    )

    def compute_metrics(eval_pred):
        logits, labels = eval_pred
        preds = np.argmax(logits, axis=-1)
        acc = (preds == labels).mean()
        return {"accuracy": float(acc)}

    trainer = Trainer(
        model=model,
        args=args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        compute_metrics=compute_metrics,
    )

    print("Starting fine-tuning...")
    trainer.train()

    print(f"Saving model to {OUTPUT_DIR}")
    model.save_pretrained(str(OUTPUT_DIR))
    tokenizer.save_pretrained(str(OUTPUT_DIR))
    print("Done. Start the API with: uvicorn main:app --port 8001")


if __name__ == "__main__":
    train()
