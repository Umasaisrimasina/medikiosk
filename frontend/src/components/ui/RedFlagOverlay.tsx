import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Footprints, Volume2 } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useLang } from "../../LangContext";
import { t } from "../../i18n/strings";
import { PillButton } from "./PillButton";

export interface Reason { code: string; label_en: string; label_local: string }

/** Full-screen emergency overlay on the Ink gradient (Design.md 4.10). Parent supplies audio playback. */
export function RedFlagOverlay({ reasons, acknowledged, onReplay, onStaffAcknowledge }: {
  reasons: Reason[]; acknowledged: boolean; onReplay?: () => void; onStaffAcknowledge?: () => void;
}) {
  const { lang } = useLang();
  const reduce = useReducedMotion();
  const [held, setHeld] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const selfHarm = reasons.some((r) => r.code === "self_harm");

  useEffect(() => { navigator.vibrate?.(200); }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const start = () => { setHeld(true); timer.current = window.setTimeout(() => onStaffAcknowledge?.(), 1000); };
  const cancel = () => { setHeld(false); window.clearTimeout(timer.current); };

  const title = t(acknowledged ? "staffComing" : "staffAlerted", lang);
  const subtitle = lang === "en" ? null : t(acknowledged ? "staffComing" : "staffAlerted", "en");

  return (
    <motion.div role="alertdialog" aria-live="assertive" aria-label={title}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-grad-ink p-8 text-white">
      <div className="relative flex h-[140px] w-[140px] items-center justify-center">
        {!acknowledged && !reduce && [0, 0.6].map((d) => (
          <motion.span key={d} aria-hidden className="absolute inset-0 rounded-full bg-emergency/40"
            animate={{ scale: [1, 1.25, 1.25], opacity: [0.6, 0, 0] }} transition={{ duration: 1.2, repeat: Infinity, delay: d }} />
        ))}
        <span className="relative flex h-[140px] w-[140px] items-center justify-center rounded-full"
          style={{ background: acknowledged ? "var(--success)" : "var(--triage-emergency)" }}>
          {acknowledged ? <Footprints size={64} aria-hidden /> : <AlertTriangle size={64} aria-hidden />}
        </span>
      </div>
      <div className="text-center">
        <h1 className="text-[40px] font-bold leading-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-xl font-medium text-white/80">{subtitle}</p>}
        <p className="mx-auto mt-4 max-w-xl text-lg text-white/90">{t("stayHere", lang)}</p>
      </div>
      <ul className="flex flex-wrap justify-center gap-2">
        {reasons.map((r) => (
          <li key={r.code} className="rounded-full bg-white/10 px-4 py-2 text-base font-medium">
            {r.label_local || r.label_en}{r.label_local && lang !== "en" ? ` · ${r.label_en}` : ""}
          </li>
        ))}
      </ul>
      {selfHarm && <div className="rounded-card bg-white px-6 py-4 text-lg font-semibold text-ink">{t("teleManas", lang)}</div>}
      <div className="flex gap-3">
        {onReplay && <PillButton variant="ghost-light" size="md" icon={<Volume2 size={20} />} onClick={onReplay}>{t("replay", lang)}</PillButton>}
      </div>
      {!acknowledged && onStaffAcknowledge && (
        <PillButton variant="secondary" size="lg" className="absolute bottom-8" onPointerDown={start} onPointerUp={cancel} onPointerLeave={cancel}
          aria-label={`${t("staffAcknowledge", "en")} (${t("holdToAcknowledge", "en")})`}>
          {held ? t("holdToAcknowledge", "en") : t("staffAcknowledge", "en")}
        </PillButton>
      )}
    </motion.div>
  );
}
