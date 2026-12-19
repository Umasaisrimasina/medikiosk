"""Turn stored intake answers (option codes or free text) into doctor-readable English phrases."""
from typing import Optional

DURATION = {"today": "today", "1_3_days": "1-3 days", "4_7_days": "4-7 days", "over_week": "over a week"}
TIME_COURSE = {"constant": "Constant", "comes_goes": "Comes and goes", "worsening": "Worsening"}
SEX = {"M": "M", "F": "F", "O": "O"}


def pretty(value) -> str:
    """Readable text: 'abdomen_lower_right' -> 'Abdomen lower right'; lists joined; None -> ''."""
    if value is None:
        return ""
    if isinstance(value, (list, tuple)):
        return ", ".join(p for p in (pretty(v) for v in value) if p)
    text = str(value).strip().replace("_", " ")
    return text[:1].upper() + text[1:]


def as_list(value) -> list[str]:
    """Stored value as a list of readable items, dropping 'none'/'no' answers."""
    items = value if isinstance(value, list) else str(value or "").replace(";", ",").split(",")
    out = [pretty(i) for i in items if str(i).strip()]
    return [i for i in out if i.lower() not in ("none", "no", "nil", "no allergies")]


def duration_text(fields: dict) -> str:
    """Duration phrase from the onset answer."""
    onset = fields.get("onset")
    return DURATION.get(str(onset), str(onset).strip()) if onset else ""


def chief_complaint_text(fields: dict) -> str:
    """Readable chief complaint with the site when it adds information."""
    return pretty(fields.get("complaint")) if fields.get("complaint") else ""


def med_title(m: dict) -> str:
    """'Metformin 500 mg'; unreadable parts are shown as such, never guessed."""
    name = m.get("name") or "Unreadable medicine"
    return f"{name} {m['dose']}".strip() if m.get("dose") else name


def lab_title(lab: dict) -> str:
    """'HbA1c 8.2%' or 'Hemoglobin 10.2 g/dL'; unreadable value shown as such."""
    value, unit = lab.get("value"), lab.get("unit") or ""
    if value is None:
        return f"{lab.get('test')} (unreadable)"
    return f"{lab.get('test')} {value}{unit}" if unit == "%" else f"{lab.get('test')} {value} {unit}".strip()


def bmi(height_cm: Optional[float], weight_kg: Optional[float]) -> Optional[float]:
    """BMI rounded to 1 decimal (None when inputs are missing or invalid)."""
    try:
        h, w = float(height_cm), float(weight_kg)
    except (TypeError, ValueError):
        return None
    return round(w / ((h / 100) ** 2), 1) if h > 0 and w > 0 else None
