"""Convert app artwork from PNG to WebP to shrink the app download.

Usage (from artifacts/mobile):  python scripts/optimize_images.py

Each assets/images/<name>.png (except the app icon) becomes <name>.webp.
The original PNG is moved to assets-source/images/ - that folder is never
required() by the app, so it is not bundled, and it keeps the full-quality
master for future edits. Run it again after adding new PNG artwork.
"""
from pathlib import Path
import shutil

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
IMAGES = ROOT / "assets" / "images"
SOURCE = ROOT / "assets-source" / "images"
KEEP_AS_PNG = {"icon.png"}  # app icon / adaptive icon must stay PNG
MAX_SIDE = 1024
QUALITY = 82

SOURCE.mkdir(parents=True, exist_ok=True)
before = after = 0

for png in sorted(IMAGES.glob("*.png")):
    if png.name in KEEP_AS_PNG:
        continue
    with Image.open(png) as image:
        has_alpha = image.mode in ("RGBA", "LA") or "transparency" in image.info
        image = image.convert("RGBA" if has_alpha else "RGB")
        if max(image.size) > MAX_SIDE:
            image.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
        target = png.with_suffix(".webp")
        image.save(target, "WEBP", quality=QUALITY, alpha_quality=90, method=6)
    before += png.stat().st_size
    after += target.stat().st_size
    shutil.move(str(png), SOURCE / png.name)
    print(f"{png.name:<20} -> {target.name:<21} alpha={has_alpha}")

if before:
    print(f"\nTotal: {before / 1e6:.1f} MB -> {after / 1e6:.1f} MB")
