import { useMemo, useState } from "react";
import { Check, CircleHelp, Pencil, ZoomIn } from "lucide-react";
import { api, type Bbox, type Correction, type OcrResult } from "../api/client";
import { Card } from "./ui/Card";
import { Chip } from "./ui/Chip";
import { t, type StringKey } from "../i18n/strings";

interface Cell { field: string; path: string; value: string | null; label: StringKey }
interface Row { key: string; cells: Cell[]; uncertain: boolean; bbox: Bbox; flag?: "high" | "low" | "normal" | "unknown" }

/** Flatten an OCR result into editable rows. Paths follow docs/API.md, e.g. `medications[1].dose`. */
function toRows(d: OcrResult): { title: StringKey; rows: Row[] }[] {
  const cell = (path: string, field: string, value: string | null, label: StringKey): Cell => ({ field, path, value, label });
  const groups: { title: StringKey; rows: Row[] }[] = [];
  if (d.medications.length) groups.push({ title: "drDocMedicines", rows: d.medications.map((m, i) => ({
    key: `medications[${i}]`, uncertain: m.uncertain, bbox: m.bbox,
    cells: [cell(`medications[${i}].name`, "name", m.name, "drColName"), cell(`medications[${i}].dose`, "dose", m.dose, "drColDose"),
      cell(`medications[${i}].frequency`, "frequency", m.frequency, "drColFreq")],
  })) });
  if (d.labs.length) groups.push({ title: "drDocLabs", rows: d.labs.map((l, i) => ({
    key: `labs[${i}]`, uncertain: l.uncertain, bbox: l.bbox, flag: l.abnormal,
    cells: [cell(`labs[${i}].test`, "test", l.test, "drColTest"), cell(`labs[${i}].value`, "value", l.value, "drColValue"),
      cell(`labs[${i}].unit`, "unit", l.unit, "drColUnit"), cell(`labs[${i}].ref_range`, "ref_range", l.ref_range, "drColRange")],
  })) });
  if (d.diagnoses.length) groups.push({ title: "drDocDiagnoses", rows: d.diagnoses.map((x, i) => ({
    key: `diagnoses[${i}]`, uncertain: x.uncertain, bbox: x.bbox,
    cells: [cell(`diagnoses[${i}].text`, "text", x.text, "drColDiagnosis")],
  })) });
  return groups;
}

/** Image with optional zoom and amber boxes for fields that carry a bbox ([ymin,xmin,ymax,xmax], 0-1000). */
function DocImage({ src, boxes }: { src: string; boxes: { bbox: NonNullable<Bbox>; uncertain: boolean }[] }) {
  const [zoom, setZoom] = useState(false);
  return (
    <div>
      <div className={`relative overflow-auto rounded-tile border border-line bg-surface-muted ${zoom ? "max-h-[520px]" : ""}`}>
        <div className="relative" style={{ width: zoom ? "200%" : "100%" }}>
          <img src={src} alt={t("drOriginal", "en")} className="block w-full" />
          {boxes.map((b, i) => (
            <span key={i} data-testid="bbox" aria-hidden
              className={`pointer-events-none absolute rounded-sm border-2 ${b.uncertain ? "border-urgent bg-urgent/15" : "border-success/70"}`}
              style={{ top: `${b.bbox[0] / 10}%`, left: `${b.bbox[1] / 10}%`, height: `${(b.bbox[2] - b.bbox[0]) / 10}%`, width: `${(b.bbox[3] - b.bbox[1]) / 10}%` }} />
          ))}
        </div>
      </div>
      <button type="button" onClick={() => setZoom(!zoom)} aria-pressed={zoom}
        className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-brand"><ZoomIn size={16} aria-hidden />{t("drZoom", "en")}</button>
    </div>
  );
}

/** One extracted row: click a cell to edit, then Verify. Verify sends the corrections via PUT /api/documents/{id}. */
function ExtractedRow({ row, docId, onError }: { row: Row; docId: string; onError: () => void }) {
  const [values, setValues] = useState(() => Object.fromEntries(row.cells.map((c) => [c.path, c.value])));
  const [edits, setEdits] = useState<Record<string, { old: string | null; new: string }>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [editedAt, setEditedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const commit = (c: Cell, draft: string) => {
    setEditing(null);
    if (draft === (values[c.path] ?? "")) return;
    setEdits((e) => ({ ...e, [c.path]: { old: e[c.path] ? e[c.path].old : c.value, new: draft } }));
    setValues((v) => ({ ...v, [c.path]: draft }));
    setVerified(false);
  };

  const verify = async () => {
    setBusy(true);
    const changed: Correction[] = Object.entries(edits).map(([path, e]) => ({ path, old: e.old, new: e.new }));
    // No edit: confirm the key field unchanged (old === new), as in docs/API.md.
    const body = changed.length ? changed : [{ path: row.cells[1]?.path ?? row.cells[0].path, old: values[row.cells[1]?.path ?? row.cells[0].path], new: values[row.cells[1]?.path ?? row.cells[0].path] }];
    try {
      const res = await api.updateDocument(docId, body);
      setVerified(res.applied.length > 0);
      if (changed.length) setEditedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    } catch { onError(); } finally { setBusy(false); }
  };

  const amber = row.uncertain && !verified;
  const flagTone = row.flag === "high" || row.flag === "low" ? "text-emergency" : "text-text-secondary";
  return (
    <tr className={amber ? "bg-urgent/15" : ""} data-uncertain={amber}>
      {row.cells.map((c) => (
        <td key={c.path} className="px-2 py-2 align-top">
          {editing === c.path ? (
            <input autoFocus defaultValue={values[c.path] ?? ""} aria-label={t(c.label, "en")}
              onBlur={(e) => commit(c, e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") commit(c, e.currentTarget.value); if (e.key === "Escape") setEditing(null); }}
              className="h-9 w-full min-w-[80px] rounded-tile border border-brand px-2 text-base text-ink outline-none" />
          ) : (
            <button type="button" title={t("drClickEdit", "en")} aria-label={`${t(c.label, "en")}: ${values[c.path] ?? t("drEmpty", "en")}`}
              onClick={() => setEditing(c.path)} className="group flex items-center gap-1 text-left text-base text-ink">
              {edits[c.path] && edits[c.path].old && <s className="text-sm text-text-tertiary">{edits[c.path].old}</s>}
              <span className={values[c.path] ? "" : "text-text-tertiary"}>{values[c.path] || t("drEmpty", "en")}</span>
              <Pencil size={12} aria-hidden className="text-text-tertiary opacity-0 group-hover:opacity-100" />
            </button>
          )}
        </td>
      ))}
      <td className={`px-2 py-2 align-top text-sm font-semibold ${flagTone}`}>{row.flag && row.flag !== "unknown" ? row.flag.toUpperCase() : ""}</td>
      <td className="px-2 py-2 align-top">
        {amber && <p className="mb-1 flex items-center gap-1 text-xs text-ink"><CircleHelp size={14} aria-hidden />{t("drUnclear", "en")}</p>}
        {verified
          ? <Chip tone="success" icon={<Check size={12} aria-hidden />}>{t("drVerified", "en")}</Chip>
          : <button type="button" disabled={busy} onClick={() => void verify()}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-surface-muted px-3 text-sm font-semibold text-ink hover:bg-success/15"><Check size={14} aria-hidden />{t("drVerify", "en")}</button>}
        {editedAt && <p className="mt-1 text-xs text-text-tertiary">{t("drEditedAt", "en")} · {editedAt}</p>}
      </td>
    </tr>
  );
}

/** Doctor's Documents tab: one card per scanned document, original image left, extracted table right. */
export function DocumentReview({ docs, onError }: { docs: OcrResult[]; onError: () => void }) {
  return (
    <div className="space-y-4">
      {docs.map((d) => <DocumentCard key={d.doc_id} doc={d} onError={onError} />)}
    </div>
  );
}

function DocumentCard({ doc, onError }: { doc: OcrResult; onError: () => void }) {
  const groups = useMemo(() => toRows(doc), [doc]);
  const boxes = groups.flatMap((g) => g.rows).filter((r) => r.bbox).map((r) => ({ bbox: r.bbox as NonNullable<Bbox>, uncertain: r.uncertain }));
  const title = doc.doc_type.replace(/_/g, " ");
  return (
    <Card label={`${title}${doc.doc_date ? ` · ${doc.doc_date}` : ""}${doc.prescriber ? ` · ${doc.prescriber}` : ""}`}>
      <div className="grid gap-4 xl:grid-cols-2">
        <DocImage src={doc.image_url} boxes={boxes} />
        <div className="overflow-x-auto">
          {doc.warnings.map((w) => <p key={w} className="mb-2 text-sm text-text-secondary">{w}</p>)}
          {groups.map((g) => (
            <div key={g.title} className="mb-3">
              <p className="mb-1 text-xs font-medium uppercase text-text-secondary">{t(g.title, "en")}</p>
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs text-text-secondary">
                    {g.rows[0].cells.map((c) => <th key={c.path} className="px-2 py-1 font-medium">{t(c.label, "en")}</th>)}
                    <th className="px-2 py-1 font-medium">{g.title === "drDocLabs" ? t("drColFlag", "en") : ""}</th><th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {g.rows.map((r) => <ExtractedRow key={r.key} row={r} docId={doc.doc_id} onError={onError} />)}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
