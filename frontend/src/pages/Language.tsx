import { useNavigate } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { useLang } from "../LangContext";
import { LANGS, t, type Lang } from "../i18n/strings";

const NAMES: Record<Lang, string> = { en: "English", hi: "हिन्दी", te: "తెలుగు", ta: "தமிழ்" };

/** Route "/language": four big language cards (placeholder). */
export default function Language() {
  const { lang, setLang } = useLang();
  const nav = useNavigate();
  return (
    <Page title={t("chooseLanguage", lang)}>
      <div className="grid grid-cols-2 gap-4">
        {LANGS.map((l) => (
          <button
            key={l}
            onClick={() => { setLang(l); nav("/kiosk"); }}
            className="min-h-16 rounded-card bg-surface-muted p-8 text-2xl font-semibold"
          >
            {NAMES[l]}
          </button>
        ))}
      </div>
    </Page>
  );
}
