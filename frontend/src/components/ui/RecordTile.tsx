import type { ReactNode } from "react";

/** Record grid tile: icon top-left, title and count bottom (Design.md 4.12). */
export function RecordTile({ icon, title, count, abnormal, disabled, comingSoonLabel, onClick }:
  { icon: ReactNode; title: string; count: string; abnormal?: boolean; disabled?: boolean; comingSoonLabel?: string; onClick?: () => void }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`flex h-[120px] w-full flex-col justify-between rounded-card bg-surface p-4 text-left shadow-card transition active:scale-[0.97] ${disabled ? "opacity-50" : ""}`}>
      <span className="text-ink">{icon}</span>
      <span>
        <span className="block text-[17px] font-semibold text-ink">{title}</span>
        <span className={`block text-[13px] font-medium ${abnormal ? "text-emergency" : "text-text-secondary"}`}>
          {disabled && comingSoonLabel ? comingSoonLabel : count}
        </span>
      </span>
    </button>
  );
}
