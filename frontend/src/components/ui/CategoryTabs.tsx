/** Horizontally scrolling text tabs on the gradient; the active tab is white and bold. */
export function CategoryTabs<T extends string>({ tabs, value, onChange }:
  { tabs: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="flex gap-6 overflow-x-auto whitespace-nowrap pr-8 [mask-image:linear-gradient(90deg,#000_90%,transparent)]">
      {tabs.map((tab) => (
        <button key={tab.value} role="tab" aria-selected={tab.value === value} type="button" onClick={() => onChange(tab.value)}
          className={`text-[17px] leading-[22px] ${tab.value === value ? "font-semibold text-white" : "font-medium text-on-gradient-muted"}`}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}
