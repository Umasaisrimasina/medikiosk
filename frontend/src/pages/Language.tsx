import { useNavigate } from "react-router-dom";
import { KioskSplit } from "../components/KioskSplit";
import { LanguageCards } from "../components/LanguageCards";
import { Disclaimer } from "../components/ui/Disclaimer";
import { Logo } from "../components/ui/Logo";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Route "/language": language choice as its own screen (used below 1024px, where Welcome is crowded). */
export default function Language() {
  const { lang, sessionId } = useLang();
  const nav = useNavigate();
  const left = (
    <>
      <Logo tone="white" size={32} wordmark />
      <h1 className="text-[36px] font-bold leading-tight text-white">{t("chooseLanguage", lang)}</h1>
    </>
  );
  return (
    <KioskSplit left={left}>
      <div className="w-full max-w-[680px] space-y-4">
        <LanguageCards onPick={() => nav(sessionId ? "/home" : "/")} />
        <Disclaimer />
      </div>
    </KioskSplit>
  );
}
