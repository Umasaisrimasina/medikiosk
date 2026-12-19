import { VoiceOrb } from "./VoiceOrb";

/** Bottom input bar with a white field and a separate button holding the mini voice orb. */
export function AskBar({ placeholder, onOpenVoice, onSubmit, micLabel }:
  { placeholder: string; onOpenVoice: () => void; onSubmit?: (text: string) => void; micLabel: string }) {
  return (
    <form className="mx-auto flex w-full max-w-[880px] gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const v = new FormData(e.currentTarget).get("q");
        if (typeof v === "string" && v.trim()) onSubmit?.(v.trim());
      }}>
      <input name="q" placeholder={placeholder} aria-label={placeholder}
        className="h-14 flex-1 rounded-input-bar border border-line bg-surface px-5 text-lg text-ink shadow-card placeholder:text-text-tertiary" />
      <button type="button" aria-label={micLabel} onClick={onOpenVoice}
        className="flex h-14 w-14 items-center justify-center rounded-input-bar bg-surface shadow-card">
        <VoiceOrb mini />
      </button>
    </form>
  );
}
