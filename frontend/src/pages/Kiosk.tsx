import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ArrowRight, Check, Clock, Heart, Mic, MapPin, ShieldAlert, Stethoscope, X as XIcon } from "lucide-react";
import { BodyMap } from "../components/BodyMap";
import { FilledChips } from "../components/FilledChips";
import { IconGrid } from "../components/IconGrid";
import { KioskSplit } from "../components/KioskSplit";
import { NumberPad } from "../components/NumberPad";
import { PainScale } from "../components/PainScale";
import { Stepper } from "../components/Stepper";
import { Disclaimer } from "../components/ui/Disclaimer";
import { Logo } from "../components/ui/Logo";
import { PillButton } from "../components/ui/PillButton";
import { ProgressBar } from "../components/ui/ProgressBar";
import { QuestionCard } from "../components/ui/QuestionCard";
import { VoiceOrb } from "../components/ui/VoiceOrb";
import { MicButton } from "../components/MicButton";
import { useListener } from "../voice/useListener";
import { useIntake } from "../IntakeContext";
import { useLang } from "../LangContext";
import { t, type StringKey } from "../i18n/strings";

/** SOCRATES-based stepper groups; each lists the question ids it covers. */
const STEPS: { key: StringKey; ids: string[] }[] = [
  { key: "stepBasics", ids: ["name", "age", "sex"] },
  { key: "stepComplaint", ids: ["chief_complaint"] },
  { key: "stepSite", ids: ["site"] },
  { key: "stepOnset", ids: ["onset"] },
  { key: "stepCharacter", ids: ["character"] },
  { key: "stepRadiation", ids: ["radiation"] },
  { key: "stepAssociated", ids: ["associations"] },
  { key: "stepTiming", ids: ["time_course"] },
  { key: "stepRelieving", ids: ["exacerbating_relieving"] },
  { key: "stepSeverity", ids: ["severity"] },
  { key: "stepHistory", ids: ["allergies", "current_meds", "past_history"] },
  { key: "stepAyush", ids: ["ayush_mode", "appetite", "digestion", "energy", "food_habits", "height_cm", "weight_kg", "prakriti_build", "prakriti_heat", "prakriti_sleep", "prakriti_hunger"] },
];

/** Icon per question, as in Design.md 4.9 (map-pin for site, clock for onset, activity for character...). */
function questionIcon(id: string | null) {
  const p = { size: 48, strokeWidth: 1.5, "aria-hidden": true } as const;
  if (id === "site") return <MapPin {...p} />;
  if (id === "onset" || id === "time_course") return <Clock {...p} />;
  if (id === "character" || id === "severity") return <Activity {...p} />;
  if (id === "allergies") return <ShieldAlert {...p} />;
  if (id === "past_history" || id === "current_meds") return <Heart {...p} />;
  return <Stethoscope {...p} />;
}

/** K4: one question per screen (pattern L1): stepper on the left, QuestionCard on the right. */
export default function Kiosk() {
  const { lang, sessionId } = useLang();
  const { current, filled, answered, loading, error, begin, submit } = useIntake();
  const nav = useNavigate();
  const [choice, setChoice] = useState<string[]>([]);
  const [pain, setPain] = useState<number | null>(null);
  const [text, setText] = useState("");
  const qid = current?.question_id ?? null;
  const mic = useListener(lang, (s) => setText((prev) => `${prev} ${s}`.trim()), { spaceBar: current?.input_type === "free_text" });

  useEffect(() => { if (!sessionId) nav("/", { replace: true }); else void begin(); }, [sessionId, begin, nav]);
  useEffect(() => { setChoice([]); setPain(null); setText(""); }, [qid]);
  useEffect(() => { if (current?.done) nav("/done"); }, [current?.done, nav]);

  const type = current?.input_type ?? null;
  const canNext = useMemo(() => {
    if (!current || loading) return false;
    if (type === "pain_scale") return pain !== null;
    if (type === "free_text" || type === "number") return text.trim().length > 0;
    return choice.length > 0;
  }, [current, loading, type, pain, text, choice]);

  const next = () => {
    if (!canNext || !type) return;
    if (type === "pain_scale") void submit({ answer_value: pain, input_mode: "tap" });
    else if (type === "free_text") void submit({ answer_text: text.trim(), input_mode: "text" });
    else if (type === "number") void submit({ answer_value: Number(text), input_mode: "tap" });
    else if (type === "multi_choice") void submit({ answer_value: choice, input_mode: "tap" });
    else void submit({ answer_value: choice[0], input_mode: "tap" });
  };

  // A transient error (e.g. a cold free-tier instance timing out) leaves us on the same question;
  // always offer a retry that re-runs the last step so the flow never looks stuck.
  const retry = () => { if (current) next(); else void begin(); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.target as HTMLElement | null)?.tagName !== "BUTTON") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const stepIndex = Math.max(0, STEPS.findIndex((s) => qid && s.ids.includes(qid)));
  const steps = STEPS.map((s) => ({ key: s.key, label: t(s.key, lang), sub: lang === "en" ? undefined : t(s.key, "en") }));

  const left = (
    <>
      <Logo tone="white" size={32} wordmark />
      <p className="text-lg font-semibold text-white">{t("questionOf", lang)} {answered + 1}</p>
      <div className="hidden flex-1 kiosk:block"><Stepper steps={steps} current={stepIndex} /></div>
      <div className="hidden items-center gap-3 kiosk:flex">
        <VoiceOrb mini />
        <PillButton variant="ghost-light" size="md" icon={<Mic size={18} aria-hidden />} onClick={() => nav("/voice")}>{t("answerByVoice", lang)}</PillButton>
      </div>
    </>
  );

  const yesNo = (
    <div className="grid grid-cols-2 gap-4">
      {(current?.options ?? []).map((o) => {
        const on = choice[0] === o.value;
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => setChoice([o.value])}
            className={`flex h-20 items-center justify-center gap-3 rounded-cta border-2 text-2xl font-semibold ${on ? "border-brand bg-blush text-ink" : "border-transparent bg-surface text-ink shadow-card"}`}>
            {o.value === "yes" ? <Check size={28} aria-hidden /> : <XIcon size={28} aria-hidden />}{o.label}
          </button>
        );
      })}
    </div>
  );

  let answer = null;
  if (current && type) {
    if (type === "choice" || type === "multi_choice") answer = <IconGrid options={current.options} multi={type === "multi_choice"} selected={choice} onChange={setChoice} />;
    else if (type === "body_map") answer = <BodyMap options={current.options} value={choice[0] ?? null} onChange={(v) => setChoice([v])} />;
    else if (type === "pain_scale") answer = <PainScale value={pain} onChange={setPain} />;
    else if (type === "yes_no") answer = yesNo;
    else if (type === "number") answer = <NumberPad value={text} onChange={setText} />;
    else answer = (
      <div className="space-y-3">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={t("typeHere", lang)} aria-label={current.question_text ?? ""}
          className="w-full rounded-tile border border-line bg-surface p-4 text-xl text-ink shadow-card" />
        <div className="flex items-center gap-3">
          <MicButton state={mic.state} label={t("holdMic", lang)} size={56} onStart={() => void mic.start()} onStop={() => void mic.stop()} />
          <PillButton variant="chip" onClick={() => setText(t("noneAnswer", lang))}>{t("noneAnswer", lang)}</PillButton>
          <span className="text-sm text-text-secondary">{mic.state === "listening" ? mic.interim || t("listening", lang) : t("holdToTalk", lang)}</span>
        </div>
      </div>
    );
  }

  return (
    <KioskSplit left={left}>
      <div className="w-full max-w-[680px] space-y-3">
        <div className="rounded-full bg-ink/10"><ProgressBar value={current?.progress ?? 0} /></div>
        <FilledChips fields={filled} />
        {current?.ack && !error && (
          <p className="text-center text-base font-medium text-brand">{current.ack}</p>
        )}
        {error && (
          <p role="alert" className="text-center text-sm font-semibold text-emergency">
            {t("errorGeneric", lang)} <button type="button" className="underline" onClick={retry}>{t("retry", lang)}</button>
          </p>
        )}
        {current && current.question_text && (
          <QuestionCard key={qid} label={`${t("questionOf", lang)} ${answered + 1}`} icon={questionIcon(qid)} question={current.question_text}
            nextLabel={t("next", lang)} nextIcon={<ArrowRight size={22} aria-hidden />} onNext={next} nextDisabled={!canNext}
            onClose={() => nav("/home")} closeLabel={t("closeLabel", lang)}>
            {answer}
          </QuestionCard>
        )}
        {!current && !error && <p className="py-20 text-center text-xl font-medium text-text-secondary">{t("starting", lang)}</p>}
        <Disclaimer />
      </div>
    </KioskSplit>
  );
}
