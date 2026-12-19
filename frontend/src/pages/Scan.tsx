import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Route "/scan": prescription scan (built in a later step; placeholder keeps Home links working). */
export default function Scan() {
  const { lang } = useLang();
  return (
    <Page title={t("scanPrescription", lang)}>
      <p className="mb-6">{t("comingSoon", lang)}</p>
      <Link to="/home" className="text-brand underline">{t("back", lang)}</Link>
    </Page>
  );
}
