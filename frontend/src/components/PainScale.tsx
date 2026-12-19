import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Simple original line faces (not Wong-Baker): mouth curve per level. */
function Face({ mood }: { mood: number }) {
  const mouth = ["M8 15 Q12 19 16 15", "M8 16 Q12 17.5 16 16", "M8 16 L16 16", "M8 17 Q12 14 16 17", "M8 18 Q12 13 16 18"][mood];
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <path d="M8.5 9.5v.01M15.5 9.5v.01" strokeWidth="2" />
      <path d={mouth} />
    </svg>
  );
}
const FACES: Record<number, number> = { 0: 0, 3: 1, 5: 2, 7: 3, 10: 4 };

/** 0-10 pain scale: round buttons on a green-amber-red track; the selected value grows to 64px. */
export function PainScale({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  const { lang } = useLang();
  return (
    <div>
      <div className="relative rounded-full p-1.5" style={{ background: "linear-gradient(90deg, var(--triage-routine), var(--triage-urgent), var(--triage-emergency))" }}>
        <div role="radiogroup" aria-label="0-10" className="flex items-end justify-between">
          {Array.from({ length: 11 }, (_, n) => {
            const on = value === n;
            return (
              <div key={n} className="flex flex-col items-center">
                <span className={`mb-2 text-ink ${n in FACES ? "" : "invisible"}`}>{n in FACES && <Face mood={FACES[n]} />}</span>
                <button type="button" role="radio" aria-checked={on} aria-label={String(n)} onClick={() => onChange(n)}
                  className={`flex items-center justify-center rounded-full bg-white font-bold text-ink shadow-card transition-all
                    ${on ? "h-16 w-16 text-2xl ring-4 ring-brand" : "h-12 w-12 text-lg"}`}>
                  {n}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex justify-between text-sm font-medium text-text-secondary">
        <span>{t("painScaleLow", lang)}</span><span>{t("painScaleHigh", lang)}</span>
      </div>
    </div>
  );
}
