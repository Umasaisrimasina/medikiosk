import { Delete } from "lucide-react";

/** Big on-screen number pad for age and similar numeric answers. */
export function NumberPad({ value, onChange, max = 3 }: { value: string; onChange: (v: string) => void; max?: number }) {
  const press = (d: string) => value.length < max && onChange(value === "0" ? d : value + d);
  return (
    <div className="mx-auto flex w-[300px] flex-col gap-3">
      <div className="flex h-16 items-center justify-center rounded-tile bg-surface text-4xl font-bold text-ink shadow-card" aria-live="polite">
        {value || "—"}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" onClick={() => press(d)} className="h-14 rounded-tile bg-surface text-2xl font-semibold text-ink shadow-card active:scale-95">{d}</button>
        ))}
        <span />
        <button type="button" onClick={() => press("0")} className="h-14 rounded-tile bg-surface text-2xl font-semibold text-ink shadow-card active:scale-95">0</button>
        <button type="button" aria-label="Backspace" onClick={() => onChange(value.slice(0, -1))}
          className="flex h-14 items-center justify-center rounded-tile bg-surface-muted text-ink active:scale-95"><Delete size={24} aria-hidden /></button>
      </div>
    </div>
  );
}
