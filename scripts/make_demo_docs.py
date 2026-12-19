"""Generate the two synthetic demo document images (fake patient, fake lab) with Pillow.

Run once: `python scripts/make_demo_docs.py`. Output goes to backend/app/data/demo_docs/.
All content is fictional. The prescription's second dose is deliberately smudged (unreadable).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).resolve().parents[1] / "backend" / "app" / "data" / "demo_docs"
FONT_PATHS = ["/System/Library/Fonts/Supplemental/Arial.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]


def font(size: int):
    """First available TrueType font, else Pillow's default."""
    for p in FONT_PATHS:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def page(title: str, lines: list[tuple[str, int]], footer: str) -> Image.Image:
    """Draw a simple paper-like page from (text, y) lines."""
    img = Image.new("RGB", (800, 1000), (250, 248, 240))
    d = ImageDraw.Draw(img)
    d.text((40, 40), title, fill=(20, 40, 90), font=font(26))
    d.line((40, 90, 760, 90), fill=(20, 40, 90), width=2)
    for text, y in lines:
        d.text((50, y), text, fill=(30, 30, 30), font=font(24))
    d.text((40, 940), footer, fill=(120, 120, 120), font=font(16))
    return img


def prescription() -> Image.Image:
    """Fake prescription with one smudged (unreadable) dose."""
    img = page("Dr. S. Rao, MBBS - Govt. General Hospital (SAMPLE)", [
        ("Date: 12/11/2025", 120), ("Patient: Ravi Kumar, 52 M", 160), ("Rx", 230),
        ("1. Tab Metformin 500 mg  BD  x 30 days", 290),
        ("2. Tab Amlodipine  ____ mg  OD  x 30 days", 360)],
        "Synthetic document for demo only. Not a real prescription.")
    box = (230, 350, 420, 395)
    img.paste(img.crop(box).filter(ImageFilter.GaussianBlur(9)), box)
    return img


def lab_report() -> Image.Image:
    """Fake blood report with HbA1c high and Hemoglobin low against printed ranges."""
    return page("City Diagnostics Lab (SAMPLE) - Blood Report", [
        ("Date: 03/12/2025     Patient: Ravi Kumar, 52 M", 120),
        ("Test            Result     Unit     Reference", 190),
        ("HbA1c           8.2        %        4.0 - 5.6", 250),
        ("Hemoglobin      10.2       g/dL     13.0 - 17.0", 310)],
        "Synthetic document for demo only. Not a real report.")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    prescription().save(OUT / "ravi_prescription.png")
    lab_report().save(OUT / "ravi_lab_report.png")
    print("wrote", sorted(p.name for p in OUT.iterdir()))
