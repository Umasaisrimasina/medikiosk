/** MediKiosk mark: a rounded medical cross whose right arm ends in a "speech dot" (Design.md 2.6). */
export function Logo({ size = 24, tone = "red", wordmark = false }: { size?: number; tone?: "red" | "white"; wordmark?: boolean }) {
  const fill = tone === "red" ? "var(--red)" : "#ffffff";
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="MediKiosk" fill={fill}>
        <rect x="9" y="2" width="6" height="20" rx="3" />
        <rect x="2" y="9" width="14" height="6" rx="3" />
        <circle cx="20" cy="12" r="2.5" />
      </svg>
      {wordmark && (
        <span className={`font-serif text-xl font-semibold tracking-tight ${tone === "red" ? "text-ink" : "text-white"}`}>
          MediKiosk
        </span>
      )}
    </span>
  );
}
