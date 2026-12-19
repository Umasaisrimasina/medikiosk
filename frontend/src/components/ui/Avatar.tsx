/** Initials circle on blush (no stock photos). */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full bg-blush font-semibold text-brand"
      style={{ width: size, height: size, fontSize: size * 0.4 }}>
      {initials}
    </span>
  );
}
