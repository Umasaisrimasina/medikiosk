import { Link } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Route "/doctor": patient queue (placeholder). */
export default function DoctorQueue() {
  const { lang } = useLang();
  return (
    <Page title={t("doctorQueue", lang)}>
      <Link to="/doctor/demo" className="text-brand underline">/doctor/:id</Link>
    </Page>
  );
}
