/** 4px progress bar: apricot fill on a 30% white track. value is 0..1. */
export function ProgressBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-1 w-full overflow-hidden rounded-full bg-white/30">
      <div className="h-full rounded-full bg-apricot transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}
