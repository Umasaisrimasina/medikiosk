import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { AlertEvent } from "../api/client";
import { PillButton } from "./ui/PillButton";
import { t } from "../i18n/strings";

const hhmm = (iso?: string) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");

/** Pinned ink alert card with a 6px red bar; Acknowledge becomes Resolve (Design.md D1). */
export function AlertCard({ alert, onAck, onResolve }: { alert: AlertEvent; onAck: () => Promise<void>; onResolve: () => Promise<void> }) {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setFailed(false);
    try { await fn(); } catch { setFailed(true); } finally { setBusy(false); }
  };
  const reasons = alert.reasons ?? [];
  const status =
    alert.status === "awaiting_ack" ? t("drAwaitingAck", "en")
    : alert.status === "acknowledged" ? `${t("drAcknowledgedBy", "en")} ${alert.staff_name ?? "staff"} (${hhmm(alert.updated_at)})`
    : t("drResolved", "en");
  const rows: [string, string][] = [
    [t("drPatient", "en"), alert.name ?? "-"],
    [t("drTokenLocation", "en"), `${alert.token ?? "-"} · ${t("drKiosk", "en")} ${alert.kiosk_id ?? "-"}`],
    [t("drSymptoms", "en"), reasons.map((r) => `${r.label_en} (“${r.matched}”${r.label_local && r.label_local !== r.label_en ? `, ${r.label_local}` : ""})`).join("; ") || "-"],
    [t("drPriority", "en"), `🔴 ${t("drImmediate", "en")}`],
    [t("drStatus", "en"), status],
  ];
  return (
    <article className="flex overflow-hidden rounded-card bg-ink text-white shadow-float" data-testid="alert-card" data-status={alert.status}>
      <div className="w-1.5 shrink-0 bg-emergency" aria-hidden />
      <div className="flex-1 p-5">
        <dl className="grid grid-cols-[160px_1fr] gap-x-4 gap-y-1.5 text-[15px]">
          {rows.map(([k, v]) => (<div key={k} className="contents"><dt className="text-white/60">{k}</dt><dd className="font-medium">{v}</dd></div>))}
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {alert.status === "awaiting_ack" && <PillButton size="md" loading={busy} onClick={() => void run(() => onAck())}>{t("acknowledge", "en")}</PillButton>}
          {alert.status === "acknowledged" && <PillButton size="md" loading={busy} onClick={() => void run(() => onResolve())}>{t("resolve", "en")}</PillButton>}
          {alert.session_id && <PillButton variant="secondary" size="md" onClick={() => nav(`/doctor/${alert.session_id}`)}>{t("drOpenPatient", "en")}</PillButton>}
          {failed && <span role="alert" className="text-sm text-urgent">{t("errorGeneric", "en")}</span>}
        </div>
      </div>
    </article>
  );
}
