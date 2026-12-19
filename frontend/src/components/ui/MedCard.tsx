import { useRef, useState } from "react";
import { Check, Pill } from "lucide-react";
import { motion, useMotionValue } from "motion/react";
import { Chip } from "./Chip";
import { PillButton } from "./PillButton";

/** Medicine card with a slide-to-confirm pill (Design.md 4.11). */
export function MedCard({ name, strength, schedule, timing, fromScanLabel, confirmLabel, editLabel, uncertainLabel, uncertain, confirmed, onConfirm, onEdit }: {
  name: string; strength?: string; schedule?: string; timing?: string; fromScanLabel: string; confirmLabel: string; editLabel: string;
  uncertainLabel?: string; uncertain?: boolean; confirmed?: boolean; onConfirm: () => void; onEdit: () => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [done, setDone] = useState(false);
  const isDone = done || !!confirmed;
  const KNOB = 52;

  /** Confirm when the knob passes 80% of the track. */
  const release = () => {
    const max = (track.current?.offsetWidth ?? 0) - KNOB;
    if (max > 0 && x.get() >= max * 0.8) { setDone(true); onConfirm(); }
    else x.set(0);
  };

  return (
    <div className={`rounded-card bg-surface p-5 shadow-float ${uncertain ? "ring-2 ring-urgent/60" : ""}`}>
      <div className="flex items-start gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-tile bg-icon-med text-white"><Pill size={28} strokeWidth={1.75} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold text-ink">{name}{strength ? ` – ${strength}` : ""}</p>
          {schedule && <p className="text-[15px] font-medium text-text-secondary">{schedule}</p>}
          {timing && <p className="text-lg font-semibold text-brand">{timing}</p>}
          {uncertain && uncertainLabel && <p className="mt-1 text-sm font-medium text-ink">? {uncertainLabel}</p>}
        </div>
        <Chip tone="blush">{fromScanLabel}</Chip>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div ref={track} className="relative h-[52px] flex-1 overflow-hidden rounded-full bg-brand/15">
          <span className="absolute inset-0 flex items-center justify-center text-base font-semibold text-brand">{isDone ? "✓ " : ""}{confirmLabel}</span>
          {!isDone && (
            <motion.button type="button" aria-label={confirmLabel} drag="x" dragConstraints={track} dragElastic={0} dragMomentum={false}
              style={{ x }} onDragEnd={release} onClick={() => { setDone(true); onConfirm(); }}
              className="absolute left-0 top-0 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-brand text-white">
              <Check size={22} />
            </motion.button>
          )}
        </div>
        <PillButton variant="secondary" size="md" onClick={onEdit}>{editLabel}</PillButton>
      </div>
    </div>
  );
}
