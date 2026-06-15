"""
Fine-tune EfficientNet-B0 for UK wildlife species classification.

Usage:
    Organise your training images as:
        data/
          Red Kite/
            img001.jpg
            img002.jpg
            ...
          Barn Owl/
            ...

    Folder names must exactly match the "name" values in SPECIES (model.py).
    Aim for ≥50 images per class. Recommended: 100–300 per class.

    Then run:
        python3 train.py

    Outputs fine-tuned weights to ./model/efficientnet_wildwatch.pt

Expected training time: ~20-30 minutes on CPU for a small dataset.
Significantly faster on GPU (MPS on Apple Silicon, CUDA on Linux/Windows).
"""

import os
from pathlib import Path

DATA_DIR   = Path(__file__).parent / "data"
OUTPUT_DIR = Path(__file__).parent / "model"
NUM_EPOCHS = 10
BATCH_SIZE = 16
LR         = 1e-4


def train():
    try:
        import torch
        import torch.nn as nn
        from torchvision import transforms, datasets, models
        from torch.utils.data import DataLoader, random_split
    except ImportError as e:
        print(f"Missing dependency: {e}")
        print("Run: pip install torch torchvision")
        return

    if not DATA_DIR.exists():
        print(f"No training data found at {DATA_DIR}")
        print("Create data/<ClassName>/*.jpg folders and re-run.")
        return

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # ── Device ────────────────────────────────────────────────────────────────
    if torch.backends.mps.is_available():
        device = torch.device("mps")
        print("Using Apple MPS (Metal)")
    elif torch.cuda.is_available():
        device = torch.device("cuda")
        print("Using CUDA GPU")
    else:
        device = torch.device("cpu")
        print("Using CPU")

    # ── Data augmentation ─────────────────────────────────────────────────────
    train_transforms = transforms.Compose([
        transforms.RandomResizedCrop(224),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406],
                             std=[0.229, 0.224, 0.225]),
    ])

    val_transforms = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406],
                             std=[0.229, 0.224, 0.225]),
    ])

    # ── Dataset ───────────────────────────────────────────────────────────────
    full_dataset = datasets.ImageFolder(str(DATA_DIR), transform=train_transforms)
    num_classes  = len(full_dataset.classes)
    print(f"Found {len(full_dataset)} images across {num_classes} classes: {full_dataset.classes}")

    val_size   = max(1, int(0.15 * len(full_dataset)))
    train_size = len(full_dataset) - val_size
    train_set, val_set = random_split(full_dataset, [train_size, val_size])

    # Apply separate transforms to val set
    val_set.dataset = datasets.ImageFolder(str(DATA_DIR), transform=val_transforms)

    train_loader = DataLoader(train_set, batch_size=BATCH_SIZE, shuffle=True,  num_workers=2)
    val_loader   = DataLoader(val_set,   batch_size=BATCH_SIZE, shuffle=False, num_workers=2)

    # ── Model ─────────────────────────────────────────────────────────────────
    # Start from ImageNet weights (transfer learning)
    model = models.efficientnet_b0(weights=models.EfficientNet_B0_Weights.IMAGENET1K_V1)

    # Freeze feature extractor, only train classifier head initially
    for param in model.features.parameters():
        param.requires_grad = False

    in_features = model.classifier[1].in_features
    model.classifier[1] = nn.Linear(in_features, num_classes)
    model = model.to(device)

    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.classifier.parameters(), lr=LR)
    scheduler = torch.optim.lr_scheduler.StepLR(optimizer, step_size=3, gamma=0.5)

    best_val_acc = 0.0

    for epoch in range(1, NUM_EPOCHS + 1):
        # ── Unfreeze full network after epoch 3 (progressive unfreezing) ──
        if epoch == 4:
            print("Unfreezing full network for fine-tuning")
            for param in model.parameters():
                param.requires_grad = True
            optimizer = torch.optim.Adam(model.parameters(), lr=LR / 10)

        # Train
        model.train()
        train_loss, train_correct, train_total = 0.0, 0, 0
        for inputs, labels in train_loader:
            inputs, labels = inputs.to(device), labels.to(device)
            optimizer.zero_grad()
            outputs = model(inputs)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            train_loss    += loss.item() * inputs.size(0)
            train_correct += (outputs.argmax(1) == labels).sum().item()
            train_total   += inputs.size(0)

        # Validate
        model.eval()
        val_correct, val_total = 0, 0
        with torch.no_grad():
            for inputs, labels in val_loader:
                inputs, labels = inputs.to(device), labels.to(device)
                outputs = model(inputs)
                val_correct += (outputs.argmax(1) == labels).sum().item()
                val_total   += inputs.size(0)

        train_acc = train_correct / train_total
        val_acc   = val_correct   / val_total
        print(f"Epoch {epoch}/{NUM_EPOCHS}  "
              f"train_loss={train_loss/train_total:.4f}  "
              f"train_acc={train_acc:.3f}  val_acc={val_acc:.3f}")

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            torch.save(model.cpu().state_dict(), str(OUTPUT_DIR / "efficientnet_wildwatch.pt"))
            model = model.to(device)
            print(f"  ✓ New best val_acc={val_acc:.3f} — model saved")

        scheduler.step()

    print(f"\nTraining complete. Best val_acc={best_val_acc:.3f}")
    print(f"Model saved to {OUTPUT_DIR / 'efficientnet_wildwatch.pt'}")


if __name__ == "__main__":
    train()
