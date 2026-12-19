import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Route "/kiosk": question flow (placeholder). */
export default function Kiosk() {
  const { lang } = useLang();
  return (
    <Page title={t("appName", lang)}>
      <p className="mb-6">{t("kioskPlaceholder", lang)}</p>
      <Link to="/done" className="text-brand underline">{t("continue", lang)}</Link>
    </Page>
  );
}
