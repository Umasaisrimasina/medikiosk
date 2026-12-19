import type { TimelineEvent } from "../api/client";
import { TimelineItem } from "./ui/TimelineItem";
import { t } from "../i18n/strings";

const day = (iso: string) => new Date(iso).toLocaleDateString([], { day: "2-digit", month: "short" });

/** Doctor timeline: events by date, newest first, uncertain items carry an amber "Unverified" chip. */
export function Timeline({ events }: { events: TimelineEvent[] }) {
  if (events.length === 0) return <p className="rounded-card bg-surface p-6 text-ink shadow-card">{t("drNoTimeline", "en")}</p>;
  const sorted = [...events].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="rounded-card bg-surface p-5 shadow-card" data-testid="timeline">
      {sorted.map((e, i) => (
        <TimelineItem key={`${e.date}-${e.title}-${i}`} date={day(e.date)} kind={e.type} title={e.title} subtitle={e.detail}
          chip={e.abnormal ? t("high", "en") : undefined} chipTone={e.abnormal ? "danger" : "white"}
          uncertainLabel={e.uncertain ? t("unverified", "en") : undefined} last={i === sorted.length - 1} />
      ))}
    </div>
  );
}
