"""Fallback adult reference ranges, used ONLY when the report prints no range (ref_range_source="fallback").

Sex-neutral, wide ranges so the table does not over-flag. The doctor verifies every flag.
"""
import re
from typing import Optional

# canonical test -> (low, high, unit text shown in the range)
RANGES: dict[str, tuple[float, float]] = {
    "hba1c": (4.0, 5.6),
    "hemoglobin": (12.0, 17.0),
    "fasting glucose": (70.0, 99.0),
    "random glucose": (70.0, 140.0),
    "creatinine": (0.6, 1.3),
    "urea": (15.0, 45.0),
    "total cholesterol": (0.0, 200.0),
    "ldl": (0.0, 100.0),
    "hdl": (40.0, 100.0),
    "triglycerides": (0.0, 150.0),
    "wbc": (4000.0, 11000.0),
    "platelets": (150000.0, 450000.0),
    "sodium": (135.0, 145.0),
    "potassium": (3.5, 5.1),
    "tsh": (0.4, 4.0),
}
ALIASES = {
    "hb": "hemoglobin", "haemoglobin": "hemoglobin", "hgb": "hemoglobin",
    "glycated hemoglobin": "hba1c", "glycosylated hemoglobin": "hba1c", "a1c": "hba1c",
    "fbs": "fasting glucose", "fasting blood sugar": "fasting glucose",
    "fasting blood glucose": "fasting glucose", "glucose fasting": "fasting glucose",
    "rbs": "random glucose", "random blood sugar": "random glucose",
    "serum creatinine": "creatinine", "blood urea": "urea", "cholesterol": "total cholesterol",
    "ldl cholesterol": "ldl", "hdl cholesterol": "hdl", "tg": "triglycerides",
    "total wbc count": "wbc", "white blood cells": "wbc", "tlc": "wbc",
    "platelet count": "platelets", "plt": "platelets", "serum sodium": "sodium",
    "serum potassium": "potassium",
}


def canonical(test: str) -> str:
    """Lowercase test name mapped to a table key when known (else the cleaned name)."""
    name = re.sub(r"[^a-z0-9 ]", " ", (test or "").lower())
    name = re.sub(r"\s+", " ", name).strip()
    return ALIASES.get(name, name)


def parse_number(value: Optional[str]) -> Optional[float]:
    """First number in a value string such as '8.2' or '10.2 g/dL' (None when absent)."""
    m = re.search(r"-?\d+(?:[.,]\d+)?", value or "")
    return float(m.group(0).replace(",", ".")) if m else None


def parse_range(text: Optional[str]) -> Optional[tuple[Optional[float], Optional[float]]]:
    """Parse a printed range: '4.0-5.6', '4.0 – 5.6', '< 200', '> 40', '<=5.7'. None if unparseable."""
    t = (text or "").replace(",", "").strip()
    m = re.search(r"(-?\d+(?:\.\d+)?)\s*(?:-|–|—|to)\s*(-?\d+(?:\.\d+)?)", t)
    if m:
        return float(m.group(1)), float(m.group(2))
    m = re.search(r"(<=|<|≤)\s*(\d+(?:\.\d+)?)", t)
    if m:
        return None, float(m.group(2))
    m = re.search(r"(>=|>|≥)\s*(\d+(?:\.\d+)?)", t)
    if m:
        return float(m.group(2)), None
    return None


def fallback_range(test: str) -> Optional[str]:
    """Fallback range text for a test, e.g. '4.0-5.6', or None when the test is unknown."""
    rng = RANGES.get(canonical(test))
    return f"{rng[0]:g}-{rng[1]:g}" if rng else None


def classify(value: Optional[str], ref_range: Optional[str]) -> str:
    """'high' | 'low' | 'normal' | 'unknown' for a value against a range string."""
    num, rng = parse_number(value), parse_range(ref_range)
    if num is None or rng is None:
        return "unknown"
    low, high = rng
    if high is not None and num > high:
        return "high"
    if low is not None and num < low:
        return "low"
    return "normal"
