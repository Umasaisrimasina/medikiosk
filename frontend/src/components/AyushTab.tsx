import type { Summary } from "../api/client";
import { EditableRow } from "./SummaryEditor";
import { Card } from "./ui/Card";
import { t, type StringKey } from "../i18n/strings";

type Ayush = Summary["ayush"];
const SELF: { field: "vaya" | "ahara_shakti" | "vyayama_shakti" | "satmya" | "prakriti_indicative"; key: StringKey }[] = [
  { field: "vaya", key: "drAyushVaya" }, { field: "ahara_shakti", key: "drAyushAhara" }, { field: "vyayama_shakti", key: "drAyushVyayama" },
  { field: "satmya", key: "drAyushSatmya" }, { field: "prakriti_indicative", key: "drAyushPrakriti" },
];
const PHYSICIAN: { id: string; key: StringKey }[] = [
  { id: "sara", key: "drAyushSara" }, { id: "samhanana", key: "drAyushSamhanana" },
  { id: "sattva", key: "drAyushSattva" }, { id: "vikriti", key: "drAyushVikriti" },
];

/** Physician items live in `for_physician` as "id" (not yet examined) or "id: finding". */
export function physicianValue(list: string[], id: string): string {
  const hit = list.find((x) => x === id || x.startsWith(`${id}:`));
  return hit && hit.includes(":") ? hit.slice(hit.indexOf(":") + 1).trim() : "";
}

/** Return a new for_physician list with the finding for `id` set (kept even when empty so the item stays listed). */
export function setPhysicianValue(list: string[], id: string, value: string): string[] {
  const entry = value.trim() ? `${id}: ${value.trim()}` : id;
  const rest = list.filter((x) => x !== id && !x.startsWith(`${id}:`));
  return PHYSICIAN.map((p) => (p.id === id ? entry : list.find((x) => x === p.id || x.startsWith(`${p.id}:`)) ?? p.id)).concat(
    rest.filter((x) => !PHYSICIAN.some((p) => x === p.id || x.startsWith(`${p.id}:`))));
}

/** Doctor's AYUSH tab: patient-reported Dashavidha items, then the physician-only items (editable). */
export function AyushTab({ summary, onChange }: { summary: Summary; onChange: (next: Summary) => void }) {
  const a = summary.ayush;
  const set = (patch: Partial<Ayush>) => onChange({ ...summary, ayush: { ...a, ...patch } });
  const { height_cm, weight_kg, bmi } = a.pramana;
  const pramana = bmi != null ? `BMI ${bmi}${height_cm != null && weight_kg != null ? ` (${height_cm} cm, ${weight_kg} kg)` : ""}` : "";
  return (
    <div className="space-y-4">
      <Card>
        <dl className="divide-y divide-line">
          {SELF.slice(0, 1).map(({ field, key }) => (
            <EditableRow key={field} label={t(key, "en")} value={a[field]} onSave={(v) => set({ [field]: v })} />
          ))}
          <div className="grid grid-cols-[180px_1fr] items-center gap-3 py-2">
            <dt className="text-sm font-medium text-text-secondary">{t("drAyushPramana", "en")}</dt>
            <dd className={`px-3 py-2 text-base ${pramana ? "text-ink" : "text-text-tertiary"}`}>{pramana || t("drEmpty", "en")}</dd>
          </div>
          {SELF.slice(1).map(({ field, key }) => (
            <EditableRow key={field} label={t(key, "en")} value={a[field]} onSave={(v) => set({ [field]: v })} />
          ))}
        </dl>
        <p className="mt-2 text-xs text-text-secondary">{t("drAyushPrakritiNote", "en")}</p>
      </Card>
      <Card tone="muted" label={t("drAyushPhysician", "en")}>
        <p className="mb-2 text-sm text-text-secondary">{t("drAyushPhysicianHint", "en")}</p>
        <dl className="divide-y divide-line" data-testid="ayush-physician">
          {PHYSICIAN.map(({ id, key }) => (
            <EditableRow key={id} label={t(key, "en")} value={physicianValue(a.for_physician, id)}
              onSave={(v) => set({ for_physician: setPhysicianValue(a.for_physician, id, v) })} />
          ))}
        </dl>
      </Card>
    </div>
  );
}
