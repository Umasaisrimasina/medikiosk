import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Activity, ArrowLeft, Check, FileText, FlaskConical, HeartPulse, Pill, ShieldAlert, Stethoscope } from "lucide-react";
import { api, type OcrResult, type Summary, type TimelineEvent, type TriageLevel } from "../api/client";
import { AyushTab } from "../components/AyushTab";
import { DocumentReview } from "../components/DocumentReview";
import { SummaryEditor } from "../components/SummaryEditor";
import { Timeline } from "../components/Timeline";
import { Avatar } from "../components/ui/Avatar";
import { Chip } from "../components/ui/Chip";
import { Disclaimer } from "../components/ui/Disclaimer";
import { GradientScreen } from "../components/ui/GradientScreen";
import { IconButton } from "../components/ui/IconButton";
import { PillButton } from "../components/ui/PillButton";
import { RecordTile } from "../components/ui/RecordTile";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { TriageBadge } from "../components/ui/TriageBadge";
import { t } from "../i18n/strings";

type Tab = "summary" | "documents" | "timeline" | "ayush";
type Fhir = { state: "checking" } | { state: "valid" } | { state: "issues"; count: number } | { state: "error" };
const SEX: Record<string, string> = { M: "Male", F: "Female", O: "Other" };

/** D2: doctor's patient page. Summary / Documents / Timeline / AYUSH on the left, record tiles on the right. */
export default function DoctorPatient() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [level, setLevel] = useState<TriageLevel>("none");
  const [tab, setTab] = useState<Tab>("summary");
  const [error, setError] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [docs, setDocs] = useState<OcrResult[]>([]);
  const [docsError, setDocsError] = useState(false);
  const [fhir, setFhir] = useState<Fhir>({ state: "checking" });

  const checkFhir = useCallback(async () => {
    setFhir({ state: "checking" });
    try {
      const v = await api.validateFhir(id);
      setFhir(v.valid ? { state: "valid" } : { state: "issues", count: v.errors.length });
    } catch { setFhir({ state: "error" }); }
  }, [id]);

  useEffect(() => {
    let live = true;
    setSummary(null); setError(false);
    api.generateSummary(id).then((s) => { if (live) setSummary(s); }).catch(() => { if (live) setError(true); });
    api.timeline(id).then((r) => { if (live) setEvents(r.events); }).catch(() => undefined);
    api.queue().then((q) => { const me = q.find((r) => r.session_id === id); if (live && me) setLevel(me.red_flag_level); }).catch(() => undefined);
    api.documents(id).then((r) => { if (live) setDocs(r.documents); }).catch(() => { if (live) setDocsError(true); });
    void checkFhir();
    return () => { live = false; };
  }, [id, checkFhir]);

  /** Persist a doctor edit (PUT /api/summary) and show a small status line. */
  const save = useCallback(async (next: Summary) => {
    setSummary(next);
    try { setSummary(await api.saveSummary(id, next)); setNote(t("drSaved", "en")); void checkFhir(); }
    catch { setNote(t("drSaveError", "en")); }
  }, [id, checkFhir]);

  const download = async () => {
    try {
      const bundle = await api.fhir(id);
      const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/fhir+json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: `fhir-${summary?.patient.token ?? id}.json` });
      a.click(); URL.revokeObjectURL(url);
    } catch { setNote(t("drSaveError", "en")); }
  };

  if (error) return <div className="p-10"><p role="alert" className="text-emergency">{t("drLoadError", "en")}</p><PillButton variant="secondary" onClick={() => nav("/doctor")}>{t("drBack", "en")}</PillButton></div>;
  if (!summary) return <div className="p-10 text-ink">{t("drLoading", "en")}</div>;

  const p = summary.patient;
  const approved = summary.review_status === "approved";
  const jump = (sec: string) => { setTab("summary"); setTimeout(() => document.getElementById(sec)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); };
  const tabs = [
    { value: "summary" as const, label: t("drTabSummary", "en") }, { value: "documents" as const, label: t("drTabDocuments", "en") },
    { value: "timeline" as const, label: t("drTabTimeline", "en") }, { value: "ayush" as const, label: t("drTabAyush", "en") },
  ];
  const badge = fhir.state === "valid" ? <Chip tone="success">{t("drFhirValid", "en")}</Chip>
    : fhir.state === "issues" ? <Chip tone="amber">{t("drFhirIssues", "en")}: {fhir.count}</Chip>
    : <Chip>{t("drFhirChecking", "en")}</Chip>;

  return (
    <div className="min-h-[100dvh] bg-blush pb-28 print:bg-white">
      <GradientScreen variant="screen" className="!min-h-0 h-[200px] print:hidden">
        <div className="mx-auto max-w-[1200px] px-6 pt-5">
          <IconButton variant="light" label={t("drBack", "en")} onClick={() => nav("/doctor")}><ArrowLeft size={20} /></IconButton>
          <div className="mt-4 flex items-center gap-4">
            <Avatar name={p.name ?? "Patient"} size={64} />
            <div className="flex-1">
              <h1 className="text-[28px] font-semibold text-white">{p.name ?? "Unknown"}</h1>
              <p className="text-base text-white/85">{[p.age, p.sex ? SEX[p.sex] ?? p.sex : null].filter((x) => x != null).join(" · ")} · {t("token", "en")} {p.token}</p>
              <p className="mt-1 flex items-center gap-2 text-sm text-white/85">
                <span>{t("abha", "en")} MOCK-{p.token}</span>
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium text-white">{t("abdmMock", "en")}</span>
              </p>
            </div>
            <TriageBadge level={level} english />
          </div>
        </div>
      </GradientScreen>
      <h1 className="hidden px-6 pt-6 text-2xl font-semibold text-ink print:block">MediKiosk · {p.name} · {p.token}</h1>
      <Disclaimer className="hidden px-6 !text-left print:block" />

      <div className="mx-auto -mt-8 grid max-w-[1200px] gap-6 px-6 lg:grid-cols-[3fr_2fr] print:mt-0 print:block">
        <section>
          <div className="mb-4 print:hidden"><SegmentedControl<Tab> value={tab} onChange={setTab} options={tabs} onGradient={false} /></div>
          {tab === "summary" && <SummaryEditor key={summary.generated_at} summary={summary} onChange={(n) => void save(n)} />}
          {tab === "documents" && (docs.length
            ? <DocumentReview docs={docs} onError={() => setNote(t("drSaveError", "en"))} />
            : <p className="rounded-card bg-surface p-6 text-ink shadow-card">{docsError ? t("drDocsLoadError", "en") : t("drNoDocs", "en")}</p>)}
          {tab === "timeline" && <Timeline events={events} />}
          {tab === "ayush" && <AyushTab summary={summary} onChange={(n) => void save(n)} />}
        </section>
        <aside className="grid grid-cols-2 content-start gap-3 print:hidden" aria-label={t("recordsLabel", "en")}>
          <RecordTile icon={<Stethoscope size={24} strokeWidth={1.5} />} title={t("drConditions", "en")} count={`${summary.past_history.length}`} onClick={() => jump("sec-conditions")} />
          <RecordTile icon={<Pill size={24} strokeWidth={1.5} />} title={t("drMedications", "en")} count={`${summary.current_medications.length} ${t("drCurrent", "en")}`} onClick={() => jump("sec-medications")} />
          <RecordTile icon={<Activity size={24} strokeWidth={1.5} />} title={t("drVitals", "en")} count={`${t("drSeverity", "en")} ${summary.hpi_socrates.severity || "-"}`} onClick={() => jump("sec-vitals")} />
          <RecordTile icon={<FlaskConical size={24} strokeWidth={1.5} />} title={t("drLabs", "en")} count={`${summary.abnormal_reports.length} ${t("drAbnormal", "en")}`} abnormal={summary.abnormal_reports.length > 0} onClick={() => jump("sec-labs")} />
          <RecordTile icon={<ShieldAlert size={24} strokeWidth={1.5} />} title={t("drAllergies", "en")} count={`${summary.allergies.length}`} onClick={() => jump("sec-allergies")} />
          <RecordTile icon={<FileText size={24} strokeWidth={1.5} />} title={t("drDocs", "en")} count={`${docs.length} ${t("drDocCount", "en")}`} onClick={() => setTab("documents")} />
          <div className="col-span-2 flex items-center gap-2 text-sm text-text-secondary"><HeartPulse size={16} aria-hidden />{note}</div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 py-3 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 px-6">
          <Disclaimer className="mr-auto !text-left" />
          {badge}
          <PillButton variant="secondary" onClick={() => void download()}>{t("drDownloadFhir", "en")}</PillButton>
          <PillButton variant="secondary" onClick={() => window.print()}>{t("drPrint", "en")}</PillButton>
          <PillButton className={approved ? "!bg-success" : ""} icon={approved ? <Check size={18} aria-hidden /> : undefined} disabled={approved}
            onClick={() => void save({ ...summary, review_status: "approved" })}>
            {approved ? t("drApproved", "en") : t("drApprove", "en")}
          </PillButton>
        </div>
      </div>
    </div>
  );
}
