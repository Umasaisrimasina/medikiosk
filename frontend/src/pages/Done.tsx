import { Page } from "../components/ui/Page";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Route "/done": token screen (placeholder). */
export default function Done() {
  const { lang } = useLang();
  return <Page title={t("doneTitle", lang)}><p>{t("tagline", lang)}</p></Page>;
}
