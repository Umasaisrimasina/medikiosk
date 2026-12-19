import { useLang } from "../../LangContext";
import { t } from "../../i18n/strings";

/** Mandatory "Assists intake" footer, shown in the chosen language and in English. */
export function Disclaimer({ className = "" }: { className?: string }) {
  const { lang } = useLang();
  const en = t("disclaimer", "en");
  const local = lang === "en" ? null : t("disclaimer", lang);
  return (
    <p className={`text-center text-[13px] font-medium text-text-secondary ${className}`}>
      {local ? `${local} · ${en}` : en}
    </p>
  );
}
