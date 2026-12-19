import { useEffect, useRef, useState, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, Camera, FileUp, ImagePlus } from "lucide-react";
import { WebcamCapture } from "../components/WebcamCapture";
import { api, type OcrLab, type OcrMedication, type OcrResult } from "../api/client";
import { KioskSplit } from "../components/KioskSplit";
import { Card } from "../components/ui/Card";
import { Disclaimer } from "../components/ui/Disclaimer";
import { Logo } from "../components/ui/Logo";
import { MedCard } from "../components/ui/MedCard";
import { PillButton } from "../components/ui/PillButton";
import { VoiceOrb } from "../components/ui/VoiceOrb";
import { useLang } from "../LangContext";
import { t, type StringKey } from "../i18n/strings";

/** A medicine after the patient has looked at it (names and doses may be edited locally). */
interface MedRow { key: string; docId: string; index: number; med: OcrMedication }

/** K5: drag-and-drop or choose a photo, POST /api/ocr, then confirm medicines and see lab values. */
export default function Scan() {
  const { lang, sessionId } = useLang();
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [cam, setCam] = useState(false);
  const [meds, setMeds] = useState<MedRow[]>([]);
  const [labs, setLabs] = useState<OcrLab[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: "", dose: "" });
  const [confirmed, setConfirmed] = useState<Set<string>>(new Set());
  const en = (k: StringKey) => (lang === "en" ? null : t(k, "en"));

  useEffect(() => { if (!sessionId) nav("/", { replace: true }); }, [sessionId, nav]);

  /** Upload one file and add its medicines and labs to the lists. */
  const upload = async (file: File | undefined) => {
    if (!file || !sessionId) return;
    setBusy(true); setFailed(false);
    try {
      const res: OcrResult = await api.ocr(sessionId, file);
      setMeds((m) => [...m, ...res.medications.map((med, index) => ({ key: `${res.doc_id}-${index}`, docId: res.doc_id, index, med }))]);
      setLabs((l) => [...l, ...res.labs]);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); void upload(e.dataTransfer.files[0]); };

  const startEdit = (row: MedRow) => { setEditing(row.key); setDraft({ name: row.med.name ?? "", dose: row.med.dose ?? "" }); };
  /** Save the patient's correction locally and log it through PUT /api/documents. */
  const saveEdit = (row: MedRow) => {
    const corrections = [
      { path: `medications[${row.index}].name`, old: row.med.name, new: draft.name },
      { path: `medications[${row.index}].dose`, old: row.med.dose, new: draft.dose },
    ].filter((c) => c.old !== c.new);
    setMeds((m) => m.map((r) => (r.key === row.key ? { ...r, med: { ...r.med, name: draft.name, dose: draft.dose || null, uncertain: false } } : r)));
    setEditing(null);
    if (corrections.length) void api.updateDocument(row.docId, corrections).catch(() => undefined);
  };

  const empty = meds.length === 0 && labs.length === 0;

  const left = (
    <>
      <Logo tone="white" size={32} wordmark />
      <div className="text-white">
        <h1 className="text-[36px] font-bold leading-tight kiosk:text-[44px]">{t("scanPrescription", lang)}</h1>
        {en("scanPrescription") && <p className="mt-1 text-xl font-medium text-white/85">{en("scanPrescription")}</p>}
        <p className="mt-4 max-w-md text-base text-white/80">{t("cardScanBody", lang)}</p>
      </div>
      <div className="hidden flex-1 items-center justify-center kiosk:flex">
        <VoiceOrb state={busy ? "thinking" : "idle"} size={120} />
      </div>
    </>
  );

  return (
    <KioskSplit left={left}>
      <div className="grid w-full max-w-[920px] gap-5 xl:grid-cols-2">
        <Card tone="default" className="!rounded-card-lg">
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}
            className={`flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed p-6 text-center ${over ? "border-brand bg-blush" : "border-line bg-surface-muted"}`}
          >
            <FileUp size={44} strokeWidth={1.5} className="text-brand" aria-hidden />
            <p className="text-xl font-semibold text-ink">{t("dropHere", lang)}</p>
            {en("dropHere") && <p className="text-sm text-text-secondary">{en("dropHere")}</p>}
            <p className="text-sm text-text-secondary">{t("orDrag", lang)}</p>
            <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" data-testid="scan-file"
              onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
            <PillButton variant="secondary" size="md" icon={<ImagePlus size={20} aria-hidden />} onClick={() => input.current?.click()}>
              {t("chooseFile", lang)}{en("chooseFile") ? ` · ${en("chooseFile")}` : ""}
            </PillButton>
            <PillButton variant="secondary" size="md" icon={<Camera size={20} aria-hidden />} onClick={() => setCam(true)}>
              {t("useCamera", lang)}
            </PillButton>
            {cam && <WebcamCapture onClose={() => setCam(false)} onCapture={(f) => { setCam(false); void upload(f); }} />}
          </div>
          {failed && <p role="alert" className="mt-3 text-sm font-medium text-emergency">{t("scanFailed", lang)}</p>}
        </Card>

        <div className="space-y-4">
          {busy && (
            <Card><div className="flex items-center gap-3 text-ink"><span className="h-3 w-3 animate-pulse rounded-full bg-brand" /><span className="text-lg font-semibold">{t("reading", lang)}</span></div></Card>
          )}
          {meds.length > 0 && <h2 className="text-lg font-semibold text-ink">{t("medicinesFound", lang)}</h2>}
          {meds.map((row) => (
            <div key={row.key} className="space-y-2">
              <MedCard
                name={row.med.name ?? "?"} strength={row.med.dose ?? undefined}
                schedule={[row.med.frequency, row.med.duration].filter(Boolean).join(" · ") || undefined}
                fromScanLabel={t("fromScan", lang)} confirmLabel={t("correct", lang)} editLabel={t("edit", lang)}
                uncertain={row.med.uncertain} uncertainLabel={t("pleaseCheck", lang)}
                confirmed={confirmed.has(row.key)} onConfirm={() => setConfirmed((c) => new Set(c).add(row.key))}
                onEdit={() => startEdit(row)} />
              {editing === row.key && (
                <div className="flex flex-wrap items-center gap-2 rounded-card bg-surface p-3 shadow-card">
                  <input aria-label={t("scanName", lang)} placeholder={t("scanName", lang)} value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="h-12 min-w-0 flex-1 rounded-tile border border-line px-3 text-base" />
                  <input aria-label={t("scanDose", lang)} placeholder={t("scanDose", lang)} value={draft.dose}
                    onChange={(e) => setDraft({ ...draft, dose: e.target.value })} className="h-12 w-32 rounded-tile border border-line px-3 text-base" />
                  <PillButton size="md" onClick={() => saveEdit(row)}>{t("scanSave", lang)}</PillButton>
                </div>
              )}
            </div>
          ))}
          {labs.length > 0 && (
            <Card label={t("labValues", lang)}>
              <ul className="divide-y divide-line">
                {labs.map((l, i) => {
                  const bad = l.abnormal === "high" || l.abnormal === "low";
                  return (
                    <li key={`${l.test}-${i}`} className="flex items-center justify-between py-2.5">
                      <span className="text-base font-medium text-ink">{l.test}</span>
                      <span className={`flex items-center gap-1 text-base font-semibold ${bad ? "text-emergency" : "text-ink"} ${l.uncertain ? "rounded bg-urgent/15 px-1" : ""}`}>
                        {l.value ?? "?"} {l.unit}
                        {l.abnormal === "high" && <ArrowUp size={16} aria-label={t("high", lang)} />}
                        {l.abnormal === "low" && <ArrowDown size={16} aria-label={t("low", lang)} />}
                        {l.uncertain && <span className="text-xs font-medium text-ink">? {t("pleaseCheck", lang)}</span>}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <div className="flex w-full max-w-[920px] flex-wrap items-center justify-between gap-3">
        <PillButton variant="secondary" size="lg" onClick={() => nav("/home")}>{t("skipScan", lang)}</PillButton>
        {!empty && <PillButton size="lg" onClick={() => nav("/kiosk")}>{t("allCorrect", lang)}</PillButton>}
      </div>
      <Disclaimer />
    </KioskSplit>
  );
}
