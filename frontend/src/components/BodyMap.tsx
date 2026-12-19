import { useLang } from "../LangContext";
import { t } from "../i18n/strings";
import type { IntakeOption } from "../api/client";

interface Region { id: string; d: string }
/** Smooth front-view regions (no anatomical detail), drawn in a 200x440 box. */
const REGIONS: Region[] = [
  { id: "head", d: "M100 8 C122 8 134 26 134 48 C134 70 120 84 100 84 C80 84 66 70 66 48 C66 26 78 8 100 8 Z" },
  { id: "neck", d: "M86 86 H114 V104 H86 Z" },
  { id: "chest", d: "M64 106 H136 C140 128 138 150 134 168 H66 C62 150 60 128 64 106 Z" },
  { id: "abdomen_upper", d: "M66 170 H134 C134 184 134 196 132 208 H68 C66 196 66 184 66 170 Z" },
  { id: "abdomen_lower_left", d: "M100 210 H132 C134 226 132 240 126 252 H100 Z" },
  { id: "abdomen_lower_right", d: "M68 210 H100 V252 H74 C68 240 66 226 68 210 Z" },
  { id: "arm", d: "M58 108 C46 112 38 130 34 160 C32 190 30 216 36 238 L52 234 C52 210 54 186 58 166 Z M142 108 C154 112 162 130 166 160 C168 190 170 216 164 238 L148 234 C148 210 146 186 142 166 Z" },
  { id: "leg", d: "M74 256 H98 C98 310 96 360 92 420 H70 C70 360 72 310 74 256 Z M102 256 H126 C128 310 130 360 130 420 H108 C104 360 102 310 102 256 Z" },
];

/** Front-view body map. Tapping a region selects it (red at 85%). Selecting "back" uses the button below. */
export function BodyMap({ options, value, onChange }: { options: IntakeOption[]; value: string | null; onChange: (v: string) => void }) {
  const { lang } = useLang();
  const labelOf = (id: string) => options.find((o) => o.value === id)?.label ?? id.replace(/_/g, " ");
  const hasBack = options.some((o) => o.value === "back");
  return (
    <div className="flex flex-col items-center gap-3">
      <svg viewBox="0 0 200 440" height={300} className="max-h-[34dvh] w-auto" role="group" aria-label={t("bodyFront", lang)}>
        {REGIONS.map((r) => {
          const on = value === r.id;
          return (
            <path key={r.id} d={r.d} role="button" tabIndex={0} aria-label={labelOf(r.id)} aria-pressed={on}
              onClick={() => onChange(r.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onChange(r.id); } }}
              fill={on ? "var(--red)" : "var(--surface-muted)"} fillOpacity={on ? 0.85 : 1} stroke="var(--line)" strokeWidth="2"
              className="cursor-pointer transition-colors hover:fill-[var(--blush)]" />
          );
        })}
      </svg>
      <div className="flex items-center gap-2">
        {hasBack && (
          <button type="button" aria-pressed={value === "back"} onClick={() => onChange("back")}
            className={`h-11 rounded-full px-4 text-sm font-semibold ${value === "back" ? "bg-brand text-white" : "bg-surface-muted text-ink"}`}>
            {labelOf("back")}
          </button>
        )}
        <span className="inline-flex h-11 min-w-[8rem] items-center justify-center rounded-full bg-blush px-4 text-base font-semibold text-brand" aria-live="polite">
          {value ? labelOf(value) : "—"}
        </span>
      </div>
    </div>
  );
}
