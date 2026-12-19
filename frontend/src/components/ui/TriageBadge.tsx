import { useLang } from "../../LangContext";
import { t, type StringKey } from "../../i18n/strings";

export type TriageLevel = "emergency" | "urgent" | "none";
const STYLE: Record<TriageLevel, { color: string; key: StringKey }> = {
  emergency: { color: "var(--triage-emergency)", key: "triageEmergency" },
  urgent: { color: "var(--triage-urgent)", key: "triageUrgent" },
  none: { color: "var(--triage-routine)", key: "triageRoutine" },
};

/** Triage pill: dot + text label (never colour alone). Emergency pulses. */
export function TriageBadge({ level, english = false }: { level: TriageLevel; english?: boolean }) {
  const { lang } = useLang();
  const s = STYLE[level];
  return (
    <span className="inline-flex h-[26px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold uppercase"
      style={{ color: s.color, background: `color-mix(in srgb, ${s.color} 12%, transparent)` }}>
      <span className={`h-2 w-2 rounded-full ${level === "emergency" ? "animate-pulse" : ""}`} style={{ background: s.color }} />
      {t(s.key, english ? "en" : lang)}
    </span>
  );
}
