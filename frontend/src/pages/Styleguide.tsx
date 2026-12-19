import { Disclaimer } from "../components/ui/Disclaimer";
import { Card } from "../components/ui/Card";
import { Chip } from "../components/ui/Chip";
import { Logo } from "../components/ui/Logo";
import { PillButton, type PillVariant } from "../components/ui/PillButton";
import { ProgressBar } from "../components/ui/ProgressBar";
import { TriageBadge } from "../components/ui/TriageBadge";
import { VoiceOrb } from "../components/ui/VoiceOrb";

const VARIANTS: PillVariant[] = ["primary", "secondary", "accent", "chip"];
const SWATCHES = ["--ink", "--red", "--dark-red", "--orange", "--apricot", "--blush", "--surface-muted", "--triage-emergency", "--triage-urgent", "--triage-routine"];

/** /styleguide: design tokens and core components in one place (dev and judging aid, no patient data). */
export default function Styleguide() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-10 py-10">
      <Logo wordmark size={32} />
      <h1 className="font-serif text-3xl font-semibold text-ink">Styleguide</h1>
      <Card label="Colours">
        <div className="flex flex-wrap gap-3">
          {SWATCHES.map((v) => (
            <div key={v} className="w-28 text-xs text-text-secondary">
              <div className="h-12 rounded-tile border border-line" style={{ background: `var(${v})` }} />{v}
            </div>
          ))}
        </div>
      </Card>
      <Card label="Buttons">
        <div className="flex flex-wrap items-center gap-3">
          {VARIANTS.map((v) => <PillButton key={v} variant={v}>{v}</PillButton>)}
          <PillButton loading>Loading</PillButton>
          <PillButton disabled>Disabled</PillButton>
        </div>
      </Card>
      <Card label="Triage badges and chips">
        <div className="flex flex-wrap items-center gap-3">
          <TriageBadge level="emergency" /><TriageBadge level="urgent" /><TriageBadge level="none" />
          <Chip tone="white">Chip</Chip>
        </div>
      </Card>
      <Card label="Progress and voice orb">
        <div className="space-y-4"><div className="bg-ink/20 p-3"><ProgressBar value={0.6} /></div>
          <div className="flex gap-6"><VoiceOrb state="idle" size={96} /><VoiceOrb state="listening" size={96} /><VoiceOrb state="thinking" size={96} /></div></div>
      </Card>
      <Disclaimer className="!text-left" />
    </main>
  );
}
