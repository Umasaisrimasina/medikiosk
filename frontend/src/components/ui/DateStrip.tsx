/** Month label plus a 7-day row; the selected day is a red rounded square. Optional (cut first). */
export function DateStrip({ month, days, selected, onSelect }:
  { month: string; days: { key: string; weekday: string; day: number }[]; selected: string; onSelect: (key: string) => void }) {
  return (
    <div className="rounded-card bg-surface p-4 shadow-card">
      <p className="mb-3 text-base font-semibold text-ink">{month} ⌄</p>
      <div className="flex justify-between">
        {days.map((d) => {
          const on = d.key === selected;
          return (
            <button key={d.key} type="button" onClick={() => onSelect(d.key)} aria-pressed={on}
              className={`flex w-12 flex-col items-center rounded-lg py-2 ${on ? "bg-brand text-white" : "text-ink"}`}>
              <span className={`text-xs ${on ? "text-white" : "text-text-secondary"}`}>{d.weekday}</span>
              <span className="text-base font-semibold">{d.day}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
