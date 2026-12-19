"""Pydantic v2 models for every request/response in docs/API.md (the binding contract)."""
from typing import Literal, Optional

from pydantic import BaseModel, Field

Lang = Literal["en", "hi", "te", "ta"]
InputMode = Literal["voice", "tap", "text"]
InputType = Literal[
    "choice", "multi_choice", "body_map", "pain_scale", "free_text", "yes_no", "number"
]
TriageLevel = Literal["emergency", "urgent", "none"]
AlertStatus = Literal["awaiting_ack", "acknowledged", "resolved"]
ReviewStatus = Literal["pending_physician", "approved"]
DocType = Literal[
    "prescription", "lab_report", "diagnosis", "discharge_summary", "medicine_record", "other"
]


# --- Session / consent -------------------------------------------------------
class SessionCreate(BaseModel):
    kiosk_id: Optional[str] = None


class SessionOut(BaseModel):
    session_id: str
    token: str
    created_at: str


class ConsentIn(BaseModel):
    session_id: str
    accepted: bool
    lang: Lang


class ConsentOut(BaseModel):
    ok: bool
    consent_id: str
    timestamp: str


class DeleteSessionOut(BaseModel):
    ok: bool
    deleted: dict[str, int]


# --- Triage ------------------------------------------------------------------
class TriageReason(BaseModel):
    code: str
    label_en: str
    label_local: str
    matched: str = ""


class TriageRequest(BaseModel):
    text: str
    lang: Lang


class TriageResult(BaseModel):
    red_flag: bool
    level: TriageLevel
    reasons: list[TriageReason] = Field(default_factory=list)
    source: Literal["rules", "llm", "rules+llm"] = "rules"
    spoken_instruction_url: Optional[str] = None


# --- Intake ------------------------------------------------------------------
class IntakeOption(BaseModel):
    value: str
    label: str
    icon: Optional[str] = None


class IntakeNextRequest(BaseModel):
    session_id: str
    lang: Lang
    question_id: Optional[str] = None
    answer_text: Optional[str] = None
    answer_value: Optional[str | int | float | list[str]] = None
    input_mode: InputMode = "tap"


class IntakeNextResponse(BaseModel):
    question_id: Optional[str] = None
    field: Optional[str] = None
    question_text: Optional[str] = None
    question_audio_url: Optional[str] = None
    is_followup: bool = False
    input_type: Optional[InputType] = None
    options: list[IntakeOption] = Field(default_factory=list)
    filled_fields: list[str] = Field(default_factory=list)
    progress: float = 0.0
    done: bool = False
    red_flag: Optional[TriageResult] = None
    # Warm one-line acknowledgement of the previous answer (Gemini), shown/spoken before this question.
    ack: Optional[str] = None


# --- OCR / documents ---------------------------------------------------------
class OcrMedication(BaseModel):
    name: Optional[str] = None
    dose: Optional[str] = None
    frequency: Optional[str] = None
    duration: Optional[str] = None
    route: Optional[str] = None
    confidence: float = 0.0
    uncertain: bool = False
    alternatives: list[str] = Field(default_factory=list)
    bbox: Optional[list[int]] = None


class OcrLab(BaseModel):
    test: str
    value: Optional[str] = None
    unit: Optional[str] = None
    ref_range: Optional[str] = None
    ref_range_source: Literal["report", "fallback", "none"] = "none"
    abnormal: Literal["high", "low", "normal", "unknown"] = "unknown"
    confidence: float = 0.0
    uncertain: bool = False
    bbox: Optional[list[int]] = None


class OcrDiagnosis(BaseModel):
    text: str
    confidence: float = 0.0
    uncertain: bool = False
    bbox: Optional[list[int]] = None


class OcrResult(BaseModel):
    doc_id: str
    doc_type: DocType
    doc_date: Optional[str] = None
    prescriber: Optional[str] = None
    image_url: str
    medications: list[OcrMedication] = Field(default_factory=list)
    labs: list[OcrLab] = Field(default_factory=list)
    diagnoses: list[OcrDiagnosis] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class DocumentListOut(BaseModel):
    documents: list[OcrResult] = Field(default_factory=list)


class Correction(BaseModel):
    path: str
    old: Optional[str | int | float | bool] = None
    new: Optional[str | int | float | bool] = None


class DocumentUpdateIn(BaseModel):
    corrections: list[Correction]


class AppliedCorrection(Correction):
    verified: bool = True
    by: str = "doctor"
    timestamp: str


class DocumentUpdateOut(BaseModel):
    ok: bool
    doc_id: str
    applied: list[AppliedCorrection]


# --- Timeline ----------------------------------------------------------------
class TimelineEvent(BaseModel):
    date: str
    type: Literal["medication", "lab", "diagnosis", "visit", "intake"]
    title: str
    detail: str = ""
    abnormal: bool = False
    uncertain: bool = False
    source_doc_id: Optional[str] = None


class TimelineOut(BaseModel):
    events: list[TimelineEvent]


# --- Summary -----------------------------------------------------------------
class SummaryPatient(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    sex: Optional[str] = None
    language: Lang = "en"
    token: str


class HpiSocrates(BaseModel):
    site: str = ""
    onset: str = ""
    character: str = ""
    radiation: str = ""
    associations: str = ""
    time_course: str = ""
    exacerbating_relieving: str = ""
    severity: str = ""


class SummaryMedication(BaseModel):
    name: Optional[str] = None
    dose: Optional[str] = None
    frequency: Optional[str] = None
    route: Optional[str] = None
    verified: bool = False


class Pramana(BaseModel):
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    bmi: Optional[float] = None


class Ayush(BaseModel):
    vaya: str = ""
    pramana: Pramana = Field(default_factory=Pramana)
    ahara_shakti: str = ""
    vyayama_shakti: str = ""
    satmya: str = ""
    prakriti_indicative: str = ""
    for_physician: list[str] = Field(
        default_factory=lambda: ["sara", "samhanana", "sattva", "vikriti"]
    )


class PatientQuote(BaseModel):
    lang: Lang
    text: str


class Summary(BaseModel):
    patient: SummaryPatient
    chief_complaint: str = ""
    duration: str = ""
    hpi_socrates: HpiSocrates = Field(default_factory=HpiSocrates)
    red_flags: list[str] = Field(default_factory=list)
    current_medications: list[SummaryMedication] = Field(default_factory=list)
    allergies: list[str] = Field(default_factory=list)
    past_history: list[str] = Field(default_factory=list)
    abnormal_reports: list[str] = Field(default_factory=list)
    ayush: Ayush = Field(default_factory=Ayush)
    clinical_observations: str = ""
    narrative_en: str = ""
    patient_quotes: list[PatientQuote] = Field(default_factory=list)
    review_status: ReviewStatus = "pending_physician"
    generated_at: str = ""
    disclaimer: str = "Assists intake — not a medical diagnosis."


# --- FHIR --------------------------------------------------------------------
class FhirValidateOut(BaseModel):
    valid: bool
    errors: list[str] = Field(default_factory=list)


# --- Alerts ------------------------------------------------------------------
class AlertAckIn(BaseModel):
    staff_name: Optional[str] = None


class AlertUpdateOut(BaseModel):
    alert_id: str
    status: AlertStatus
    staff_name: Optional[str] = None
    updated_at: str


class SessionAlertOut(BaseModel):
    alert_id: Optional[str] = None
    level: Optional[TriageLevel] = None
    status: Literal["none", "awaiting_ack", "acknowledged", "resolved"] = "none"
    staff_name: Optional[str] = None


# --- Queue -------------------------------------------------------------------
class QueueItem(BaseModel):
    session_id: str
    name: Optional[str] = None
    age: Optional[int] = None
    token: str
    language: Lang
    chief_complaint: str = ""
    red_flag_level: TriageLevel = "none"
    review_status: ReviewStatus = "pending_physician"
    created_at: str


# --- Voice -------------------------------------------------------------------
class SttOut(BaseModel):
    text: str
    language_detected: Optional[str] = None
    provider: Literal["elevenlabs", "none"]


class TtsIn(BaseModel):
    text: str
    lang: Lang


# --- Demo / health -----------------------------------------------------------
class DemoLoadOut(BaseModel):
    session_id: str


class HealthOut(BaseModel):
    ok: bool = True
    llm: bool
    voice: bool
