import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Route "/": consent screen (placeholder). */
export default function Welcome() {
  const { lang } = useLang();
  return (
    <Page title={t("consentTitle", lang)}>
      <p className="mb-6 text-lg">{t("consentBody", lang)}</p>
      <Link to="/language" className="inline-block rounded-cta bg-brand px-8 py-4 font-semibold text-white shadow-cta">
        {t("consentAgree", lang)}
      </Link>
    </Page>
  );
}
