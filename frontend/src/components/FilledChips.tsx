import { Check } from "lucide-react";
import { useLang } from "../LangContext";
import { strings, t, type StringKey } from "../i18n/strings";
import { Chip } from "./ui/Chip";

const FIELD_KEYS: Record<string, StringKey> = {
  name: "fieldName", age: "fieldAge", sex: "fieldSex", complaint: "fieldComplaint", site: "fieldSite", onset: "fieldOnset",
  character: "fieldCharacter", radiation: "fieldRadiation", associations: "fieldAssociations", time_course: "fieldTimeCourse",
  severity: "fieldSeverity",
};

/** "✓ understood" chips: one per field the last answer filled, so the patient sees slot-filling working. */
export function FilledChips({ fields }: { fields: string[] }) {
  const { lang } = useLang();
  if (!fields.length) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-2" aria-live="polite">
      {fields.map((f) => {
        const key = FIELD_KEYS[f];
        const name = key && key in strings ? t(key, lang) : f;
        return <Chip key={f} tone="success" icon={<Check size={14} strokeWidth={3} aria-hidden />}>{t("understood", lang)}: {name}</Chip>;
      })}
    </div>
  );
}
