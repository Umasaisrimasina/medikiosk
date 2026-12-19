import { useState } from "react";
import { Pencil } from "lucide-react";
import type { Summary } from "../api/client";
import { Card } from "./ui/Card";
import { Chip } from "./ui/Chip";
import { LANG_NAMES, t, type StringKey } from "../i18n/strings";

type Socrates = Summary["hpi_socrates"];
const ROWS: { field: keyof Socrates; key: StringKey }[] = [
  { field: "site", key: "drSite" }, { field: "onset", key: "drOnset" }, { field: "character", key: "drCharacter" },
  { field: "radiation", key: "drRadiation" }, { field: "associations", key: "drAssociations" }, { field: "time_course", key: "drTimeCourse" },
  { field: "exacerbating_relieving", key: "drExacerbating" }, { field: "severity", key: "drSeverityRow" },
];

/** One labelled row: click to edit, Enter to save, Escape to cancel. */
export function EditableRow({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const commit = () => { setEditing(false); if (draft !== value) onSave(draft); };
  return (
    <div className="grid grid-cols-[180px_1fr] items-center gap-3 py-2">
      <dt className="text-sm font-medium text-text-secondary">{label}</dt>
      <dd>
        {editing ? (
          <input autoFocus value={draft} aria-label={label} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
            onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setDraft(value); setEditing(false); } }}
            className="h-10 w-full rounded-tile border border-brand px-3 text-base text-ink outline-none" />
        ) : (
          <button type="button" title={t("drClickEdit", "en")} onClick={() => { setDraft(value); setEditing(true); }}
            className="group flex w-full items-center justify-between rounded-tile px-3 py-2 text-left text-base text-ink hover:bg-surface-muted">
            <span className={value ? "" : "text-text-tertiary"}>{value || t("drEmpty", "en")}</span>
            <Pencil size={14} aria-hidden className="text-text-tertiary opacity-0 group-hover:opacity-100" />
          </button>
        )}
      </dd>
    </div>
  );
}

/** Doctor's Summary tab: facts row, quotes, editable SOCRATES, red flags, narrative, clinical observations. */
export function SummaryEditor({ summary, onChange }: { summary: Summary; onChange: (next: Summary) => void }) {
  const [notes, setNotes] = useState(summary.clinical_observations);
  const s = summary;
  const approved = s.review_status === "approved";
  const lines = (items: string[]) => items.length
    ? <div className="flex flex-wrap gap-2">{items.map((x) => <Chip key={x} tone="blush">{x}</Chip>)}</div>
    : <p className="text-text-tertiary">{t("drNone", "en")}</p>;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-card bg-surface p-4 shadow-card md:grid-cols-4" data-testid="facts-row">
        {([
          [t("drLanguage", "en"), LANG_NAMES[s.patient.language].english],
          [t("drDuration", "en"), s.duration || "-"],
          [t("drSeverity", "en"), s.hpi_socrates.severity || "-"],
          [t("drReview", "en"), approved ? t("drApproved", "en") : t("drPending", "en")],
        ] as [string, string][]).map(([k, v]) => (
          <div key={k}><p className="text-xs font-medium uppercase text-text-secondary">{k}</p><p className="text-[15px] font-semibold text-ink">{v}</p></div>
        ))}
      </div>

      <Card label={t("drChief", "en")}>
        <p className="text-xl font-semibold text-ink">{s.chief_complaint || "-"}</p>
        {s.patient_quotes.length > 0 && (
          <div className="mt-3 space-y-1">
            <p className="text-xs font-medium uppercase text-text-secondary">{t("drPatientWords", "en")}</p>
            {s.patient_quotes.map((q, i) => (
              <blockquote key={i} lang={q.lang} className="border-l-4 border-blush pl-3 text-lg text-ink">“{q.text}”</blockquote>
            ))}
          </div>
        )}
      </Card>

      <Card label={t("drHistory", "en")}>
        <dl className="divide-y divide-line" id="sec-vitals">
          {ROWS.map(({ field, key }) => (
            <EditableRow key={field} label={t(key, "en")} value={s.hpi_socrates[field]}
              onSave={(v) => onChange({ ...s, hpi_socrates: { ...s.hpi_socrates, [field]: v } })} />
          ))}
        </dl>
      </Card>

      <div id="sec-redflags" className="rounded-card bg-emergency/10 p-5 shadow-card">
        <p className="mb-2 text-sm font-medium text-emergency">{t("drRedFlags", "en")}</p>
        {s.red_flags.length ? <div className="flex flex-wrap gap-2">{s.red_flags.map((f) => <Chip key={f} tone="danger">{f}</Chip>)}</div>
          : <p className="text-ink">{t("drNoRedFlags", "en")}</p>}
      </div>

      <div id="sec-medications"><Card label={t("drMedications", "en")}>
        {s.current_medications.length ? (
          <ul className="space-y-2">
            {s.current_medications.map((m, i) => (
              <li key={i} className="flex items-center justify-between text-base text-ink">
                <span>{[m.name, m.dose, m.frequency].filter(Boolean).join(" · ") || "?"}</span>
                {m.verified ? <Chip tone="success">✓ {t("correct", "en")}</Chip> : <Chip tone="amber">{t("unverified", "en")}</Chip>}
              </li>
            ))}
          </ul>
        ) : <p className="text-text-tertiary">{t("drNone", "en")}</p>}
      </Card></div>

      <div id="sec-labs"><Card label={t("drLabs", "en")}>
        {s.abnormal_reports.length ? <div className="flex flex-wrap gap-2">{s.abnormal_reports.map((r) => <Chip key={r} tone="danger">{r}</Chip>)}</div>
          : <p className="text-text-tertiary">{t("drNone", "en")}</p>}
      </Card></div>

      <div id="sec-allergies"><Card label={t("drAllergies", "en")}>{lines(s.allergies)}</Card></div>
      <div id="sec-conditions"><Card label={t("drPastHistory", "en")}>{lines(s.past_history)}</Card></div>

      <Card label={t("drNarrative", "en")}>
        <p className="font-serif text-[18px] leading-7 text-ink">{s.narrative_en || t("drEmpty", "en")}</p>
      </Card>

      <Card label={t("drObservations", "en")}>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} aria-label={t("drObservations", "en")}
          onBlur={() => { if (notes !== s.clinical_observations) onChange({ ...s, clinical_observations: notes }); }}
          rows={6} placeholder={t("drObservationsHint", "en")}
          className="w-full rounded-tile border border-line bg-surface-muted p-3 text-base text-ink outline-none focus:border-brand" />
      </Card>
    </div>
  );
}
