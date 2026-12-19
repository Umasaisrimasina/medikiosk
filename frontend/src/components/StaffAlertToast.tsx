import { AnimatePresence, motion } from "motion/react";
import type { AlertEvent } from "../api/client";
import { t } from "../i18n/strings";

/** Ink toast that slides down from the top for each alert awaiting acknowledgement (Design.md D1). */
export function StaffAlertToast({ alerts, onView }: { alerts: AlertEvent[]; onView: (a: AlertEvent) => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex flex-col items-center gap-2" aria-live="assertive">
      <AnimatePresence>
        {alerts.map((a) => (
          <motion.div key={a.alert_id} role="alert" initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -80, opacity: 0 }}
            className="pointer-events-auto flex items-center gap-3 rounded-full bg-ink py-3 pl-5 pr-3 text-white shadow-float">
            <span aria-hidden className="h-3 w-3 animate-pulse rounded-full bg-emergency" />
            <span className="text-[15px] font-semibold">
              🚨 {t("drEmergencyCaps", "en")} · {a.name ?? t("drPatient", "en")} · {t("token", "en")} {a.token}
              {a.kiosk_id ? ` · ${t("drKiosk", "en")} ${a.kiosk_id}` : ""}
            </span>
            <button type="button" onClick={() => onView(a)} className="rounded-full bg-white/15 px-4 py-1.5 text-sm font-semibold hover:bg-white/25">
              {t("drView", "en")}
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
