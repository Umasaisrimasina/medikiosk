import { Activity, FlaskConical, Heart, MoreVertical, Pill } from "lucide-react";
import type { ReactNode } from "react";
import { Chip } from "./Chip";

export type TimelineKind = "lab" | "visit" | "diagnosis" | "medication" | "intake";
const KIND: Record<TimelineKind, { color: string; Icon: typeof Pill }> = {
  lab: { color: "var(--info-blue)", Icon: FlaskConical },
  visit: { color: "var(--heart-red)", Icon: Heart },
  diagnosis: { color: "var(--heart-red)", Icon: Heart },
  medication: { color: "var(--med-orange)", Icon: Pill },
  intake: { color: "var(--accent-indigo)", Icon: Activity },
};

/** Timeline row: date column, connector with icon circle, muted card (Design.md 4.13). */
export function TimelineItem({ date, kind, title, subtitle, chip, chipTone = "white", uncertainLabel, last, onMenu, menuLabel = "Menu" }: {
  date: string; kind: TimelineKind; title: string; subtitle?: string; chip?: ReactNode; chipTone?: "white" | "danger";
  uncertainLabel?: string; last?: boolean; onMenu?: () => void; menuLabel?: string;
}) {
  const { color, Icon } = KIND[kind];
  return (
    <div className="flex gap-3">
      <div className="w-14 shrink-0 pt-2 text-[15px] font-medium text-ink">{date}</div>
      <div className="flex flex-col items-center">
        <span className="flex h-9 w-9 items-center justify-center rounded-full text-white" style={{ background: color }}><Icon size={18} aria-hidden /></span>
        {!last && <span className="w-px flex-1 bg-line" />}
      </div>
      <div className="mb-3 flex flex-1 items-start justify-between rounded-card bg-surface-muted p-4">
        <div>
          <p className="text-[17px] font-semibold text-ink">{title}</p>
          {subtitle && <p className="text-sm text-text-secondary">{subtitle}</p>}
          <div className="mt-2 flex gap-2">
            {chip && <Chip tone={chipTone}>{chip}</Chip>}
            {uncertainLabel && <Chip tone="amber">{uncertainLabel}</Chip>}
          </div>
        </div>
        {onMenu && <button type="button" aria-label={menuLabel} onClick={onMenu} className="text-text-secondary"><MoreVertical size={20} /></button>}
      </div>
    </div>
  );
}
