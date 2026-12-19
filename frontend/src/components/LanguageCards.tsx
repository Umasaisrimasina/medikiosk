import { Volume2 } from "lucide-react";
import { useLang } from "../LangContext";
import { LANGS, LANG_NAMES, t, type Lang } from "../i18n/strings";
import { speak } from "../voice/voice";

/** Four big language cards. Hover or tap speaks the language name aloud; the selected card has a red border. */
export function LanguageCards({ onPick }: { onPick?: (l: Lang) => void }) {
  const { lang, setLang } = useLang();
  const pick = (l: Lang) => { setLang(l); void speak(LANG_NAMES[l].native, l); onPick?.(l); };
  return (
    <div role="radiogroup" aria-label={t("chooseLanguage", lang)} className="grid w-full grid-cols-2 gap-3 kiosk:grid-cols-4">
      {LANGS.map((l) => {
        const on = l === lang;
        return (
          <button key={l} type="button" role="radio" aria-checked={on} onClick={() => pick(l)}
            onMouseEnter={() => { if (!on) void speak(LANG_NAMES[l].native, l); }}
            className={`relative flex h-[140px] flex-col items-center justify-center gap-1 rounded-card border-2 bg-surface shadow-card transition ${on ? "border-brand" : "border-transparent"}`}>
            <span lang={l} className="text-[32px] font-bold leading-tight text-ink">{LANG_NAMES[l].native}</span>
            <span className="text-sm font-medium text-text-secondary">{LANG_NAMES[l].english}</span>
            <Volume2 size={18} className="absolute bottom-3 right-3 text-text-tertiary" aria-label={t("playName", lang)} />
          </button>
        );
      })}
    </div>
  );
}
