import type { ReactNode } from "react";
import { X } from "lucide-react";
import { motion } from "motion/react";
import { IconButton } from "./IconButton";
import { PillButton } from "./PillButton";

/** Centred modal-style question card (Design.md 4.9). The answer area is passed as children. */
export function QuestionCard({ label, icon, question, questionLocal, nextLabel, onNext, nextDisabled, onClose, closeLabel, nextIcon, children }: {
  label: string; icon?: ReactNode; question: string; questionLocal?: string; nextLabel: string;
  onNext: () => void; nextDisabled?: boolean; onClose?: () => void; closeLabel: string; nextIcon?: ReactNode; children?: ReactNode;
}) {
  return (
    <motion.section initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.26 }}
      className="mx-auto w-full max-w-[680px] rounded-card-lg bg-card-warm p-7 shadow-float">
      <header className="flex items-center justify-between">
        <span className="text-sm font-medium text-text-secondary">{label}</span>
        {onClose && <IconButton label={closeLabel} onClick={onClose}><X size={20} strokeWidth={1.75} /></IconButton>}
      </header>
      {icon && <div className="mt-4 flex justify-center text-ink">{icon}</div>}
      <h2 className="mt-3 text-center text-[34px] font-bold leading-[40px] tracking-tight text-ink">{question}</h2>
      {questionLocal && <p className="mt-2 text-center text-lg font-medium text-text-secondary">{questionLocal}</p>}
      <div className="my-6">{children}</div>
      <PillButton size="lg" fullWidth icon={nextIcon} onClick={onNext} disabled={nextDisabled}>{nextLabel}</PillButton>
    </motion.section>
  );
}
