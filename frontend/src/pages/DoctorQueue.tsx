import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Volume2 } from "lucide-react";
import { motion } from "motion/react";
import { api, type QueueItem } from "../api/client";
import { AlertCard } from "../components/AlertCard";
import { Avatar } from "../components/ui/Avatar";
import { CategoryTabs } from "../components/ui/CategoryTabs";
import { Chip } from "../components/ui/Chip";
import { Disclaimer } from "../components/ui/Disclaimer";
import { GradientScreen } from "../components/ui/GradientScreen";
import { Logo } from "../components/ui/Logo";
import { PillButton } from "../components/ui/PillButton";
import { SegmentedControl } from "../components/ui/SegmentedControl";
import { TriageBadge } from "../components/ui/TriageBadge";
import { useAlerts } from "../doctor/AlertsContext";
import { LANG_NAMES, t } from "../i18n/strings";

const REFRESH_MS = 5000;
type Tab = "all" | "emergency" | "waiting" | "approved";
type Range = "today" | "all";

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const sameDay = (iso: string) => new Date(iso).toDateString() === new Date().toDateString();

/** D1: doctor queue. Refreshes every 5s, pins alert cards, sorted emergency, urgent, then oldest. */
export default function DoctorQueue() {
  const nav = useNavigate();
  const { alerts, soundBlocked, enableSound, acknowledge, resolve } = useAlerts();
  const [rows, setRows] = useState<QueueItem[]>([]);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<Tab>("all");
  const [range, setRange] = useState<Range>("today");

  const load = useCallback(async () => {
    try { setRows(await api.queue()); setError(false); } catch { setError(true); }
  }, []);
  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);
  // A new alert changes the queue immediately instead of waiting for the next tick.
  useEffect(() => { void load(); }, [alerts.length, load]);

  const emergencies = rows.filter((r) => r.red_flag_level === "emergency").length;
  const waiting = rows.filter((r) => r.review_status !== "approved").length;
  const shown = useMemo(() => rows.filter((r) =>
    (range === "all" || sameDay(r.created_at)) &&
    (tab === "all" || (tab === "emergency" && r.red_flag_level === "emergency") ||
      (tab === "waiting" && r.review_status !== "approved") || (tab === "approved" && r.review_status === "approved"))), [rows, tab, range]);
  const openAlerts = alerts.filter((a) => a.status !== "resolved");

  const tabs: { value: Tab; label: string }[] = [
    { value: "all", label: t("drAll", "en") }, { value: "emergency", label: t("drEmergencyTab", "en") },
    { value: "waiting", label: t("drWaitingTab", "en") }, { value: "approved", label: t("drApprovedTab", "en") },
  ];

  return (
    <div className="min-h-[100dvh] bg-blush pb-16">
      <GradientScreen variant="screen" className="!min-h-0 h-[200px]">
        <div className="mx-auto max-w-[1200px] px-6 pt-5">
          <div className="flex items-center justify-between">
            <Logo tone="white" size={30} wordmark />
            <SegmentedControl<Range> value={range} onChange={setRange}
              options={[{ value: "today", label: t("drToday", "en") }, { value: "all", label: t("drAll", "en") }]} />
            <Avatar name="Dr Sharma" size={40} />
          </div>
          <h1 className="mt-4 text-[28px] font-semibold text-white">
            {t("drGreeting", "en")} · {waiting} {t("drWaiting", "en")}{emergencies > 0 ? ` · ${emergencies} ${t("drEmergency", "en")}` : ""}
          </h1>
          <div className="mt-3"><CategoryTabs tabs={tabs} value={tab} onChange={setTab} /></div>
        </div>
      </GradientScreen>

      <div className="relative mx-auto -mt-12 max-w-[1200px] space-y-4 px-6">
        {soundBlocked && (
          <button type="button" onClick={enableSound}
            className="flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-semibold text-ink shadow-card">
            <Volume2 size={18} aria-hidden /> {t("drSoundOn", "en")}
          </button>
        )}
        <div id="alert-cards" className="space-y-3">
          {openAlerts.map((a) => (
            <AlertCard key={a.alert_id} alert={a} onAck={() => acknowledge(a.alert_id)} onResolve={() => resolve(a.alert_id)} />
          ))}
        </div>
        {error && <p role="alert" className="rounded-card bg-surface p-4 text-sm font-medium text-emergency shadow-card">{t("drQueueError", "en")}</p>}
        {!error && shown.length === 0 && <p className="rounded-card bg-surface p-6 text-ink shadow-card">{t("drNoPatients", "en")}</p>}
        {shown.map((r) => (
          <motion.div key={r.session_id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-center gap-4 rounded-card bg-surface p-5 shadow-card" data-testid="queue-row">
            <TriageBadge level={r.red_flag_level} english />
            <div className="min-w-0 flex-1">
              <p className="text-[17px] font-semibold text-ink">
                {r.name ?? "Unknown"}{r.age != null ? ` · ${r.age}` : ""} · <span className="font-medium text-text-secondary">“{r.chief_complaint || "-"}”</span>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-text-secondary">
                {t("token", "en")} {r.token} · {hhmm(r.created_at)}
                <Chip>{LANG_NAMES[r.language].english}</Chip>
                <Chip tone={r.review_status === "approved" ? "success" : "amber"}>{r.review_status === "approved" ? t("drApproved", "en") : t("drPending", "en")}</Chip>
              </p>
            </div>
            <PillButton size="md" icon={<ArrowRight size={18} aria-hidden />} onClick={() => nav(`/doctor/${r.session_id}`)}>{t("drOpen", "en")}</PillButton>
          </motion.div>
        ))}
        <Disclaimer className="pt-4" />
      </div>
    </div>
  );
}
