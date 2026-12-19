import { useParams } from "react-router-dom";
import { Page } from "../components/ui/Page";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";

/** Route "/doctor/:id": summary page (placeholder). */
export default function DoctorPatient() {
  const { id } = useParams();
  const { lang } = useLang();
  return <Page title={t("doctorPatient", lang)}><p>Session: {id}</p></Page>;
}
