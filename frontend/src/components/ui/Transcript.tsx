/** Karaoke stack: older lines fade up, current question in ink, patient reply in secondary. */
export function Transcript({ previous = [], question, subtitle, reply }:
  { previous?: string[]; question: string; subtitle?: string; reply?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 text-center [mask-image:linear-gradient(180deg,transparent,#000_18%,#000_90%,transparent)]">
      {previous.slice(-2).map((line, i) => (
        <p key={i} className="text-xl font-medium text-ink/35">{line}</p>
      ))}
      <p className="text-[28px] font-semibold leading-tight text-ink kiosk:text-[40px]">{question}</p>
      {subtitle && <p className="text-xl font-medium text-text-secondary">{subtitle}</p>}
      {reply && <p className="text-[22px] font-medium text-text-secondary">“{reply}”</p>}
    </div>
  );
}
