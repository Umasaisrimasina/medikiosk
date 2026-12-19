import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Grid3x3, RotateCcw, Volume2, X } from "lucide-react";
import { FilledChips } from "../components/FilledChips";
import { MicButton } from "../components/MicButton";
import { Disclaimer } from "../components/ui/Disclaimer";
import { GradientScreen } from "../components/ui/GradientScreen";
import { IconButton } from "../components/ui/IconButton";
import { PillButton } from "../components/ui/PillButton";
import { Transcript } from "../components/ui/Transcript";
import { VoiceOrb, type OrbState } from "../components/ui/VoiceOrb";
import { Waveform } from "../components/ui/Waveform";
import { useIntake } from "../IntakeContext";
import { useLang } from "../LangContext";
import { t } from "../i18n/strings";
import { speak, stopSpeaking } from "../voice/voice";
import { useListener } from "../voice/useListener";

/** K3: voice intake (pattern L3). TTS speaks the question, push-to-talk answers, patient confirms the transcript. */
export default function Voice() {
  const { lang, sessionId } = useLang();
  const { current, filled, answered, loading, begin, submit } = useIntake();
  const nav = useNavigate();
  const [pending, setPending] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [previous, setPrevious] = useState<string[]>([]);
  const lastQ = useRef<string | null>(null);
  const ls = useListener(lang, (text) => setPending(text), { spaceBar: pending === null });

  useEffect(() => { if (!sessionId) nav("/", { replace: true }); else void begin(); }, [sessionId, begin, nav]);
  useEffect(() => { if (current?.done) nav("/done"); }, [current?.done, nav]);

  const say = () => {
    if (!current?.question_text) return;
    setSpeaking(true);
    // Speak the warm acknowledgement before the question. The pre-rendered audio is question-only,
    // so skip it when there is an ack and let TTS voice the whole line.
    const line = current.ack ? `${current.ack} ${current.question_text}` : current.question_text;
    const audio = current.ack ? undefined : current.question_audio_url ?? undefined;
    void speak(line, lang, audio).finally(() => setSpeaking(false));
  };
  useEffect(() => {
    if (!current?.question_id || current.question_id === lastQ.current) return;
    lastQ.current = current.question_id;
    setPending(null); ls.resetFailures();
    say();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.question_id]);
  useEffect(() => () => stopSpeaking(), []);

  const confirm = () => {
    if (!pending || !current) return;
    if (current.question_text) setPrevious((p) => [...p, current.question_text as string].slice(-2));
    const text = pending;
    setPending(null);
    void submit({ answer_text: text, input_mode: "voice" });
  };

  const orb: OrbState = ls.state === "listening" ? "listening" : ls.state === "thinking" || loading ? "thinking" : speaking ? "speaking" : "idle";
  const gaveUp = ls.failures >= 2;

  return (
    <GradientScreen variant="voice" rings className="flex flex-col">
      <div className="flex min-h-[100dvh] flex-col items-center px-6 py-5">
        <div className="flex w-full max-w-[880px] items-center justify-between text-white">
          <span className="rounded-full bg-white/25 px-4 py-1.5 text-sm font-semibold">{t("questionOf", lang)} {answered + 1}</span>
          <IconButton variant="light" kiosk label={t("closeLabel", lang)} onClick={() => nav("/home")}><X size={22} aria-hidden /></IconButton>
        </div>

        <div className="relative mt-4 flex w-full max-w-[880px] flex-col items-center">
          <div className="absolute top-14 w-[720px] max-w-full opacity-60"><Waveform level={ls.state === "listening" ? ls.level : undefined} bars={32} /></div>
          <VoiceOrb state={orb} size={160} level={ls.level} />
        </div>

        <div className="mt-8 w-full max-w-[880px] flex-1">
          {current?.question_text ? (
            <Transcript previous={previous.filter(Boolean)} question={current.question_text}
              reply={ls.state === "listening" ? ls.interim || t("listening", lang) : pending ?? undefined} />
          ) : (
            <p className="text-center text-2xl font-semibold text-ink">{t("starting", lang)}</p>
          )}

          <div className="mt-6 flex flex-col items-center gap-4">
            {pending && (
              <div className="flex flex-col items-center gap-3 rounded-card bg-surface/90 p-5 shadow-float">
                <p className="text-lg font-semibold text-ink">{t("confirm", lang)}</p>
                <div className="flex gap-3">
                  <PillButton size="md" icon={<Check size={20} aria-hidden />} onClick={confirm}>{t("yes", lang)}</PillButton>
                  <PillButton variant="secondary" size="md" icon={<RotateCcw size={20} aria-hidden />} onClick={() => setPending(null)}>{t("speakAgain", lang)}</PillButton>
                </div>
              </div>
            )}
            {gaveUp && !pending && (
              <div role="alert" className="flex flex-col items-center gap-3 rounded-card bg-surface/90 p-5 text-center shadow-float">
                <p className="text-lg font-semibold text-ink">{ls.denied ? t("micDenied", lang) : `${t("didNotCatch", lang)} ${t("tryIcons", lang)}`}</p>
                <PillButton icon={<Grid3x3 size={20} aria-hidden />} onClick={() => nav("/kiosk")}>{t("openIcons", lang)}</PillButton>
              </div>
            )}
            <FilledChips fields={filled} />
          </div>
        </div>

        <div className="mb-3 flex w-full max-w-[560px] items-center justify-between rounded-full bg-surface px-4 py-3 shadow-float">
          <IconButton label={t("replay", lang)} kiosk onClick={say}><Volume2 size={22} aria-hidden /></IconButton>
          <p className="px-3 text-center text-sm font-medium text-text-secondary">{t("holdToTalk", lang)}</p>
          <MicButton state={ls.state} label={t("holdMic", lang)} onStart={() => void ls.start()} onStop={() => void ls.stop()} size={64} />
        </div>
        <button type="button" onClick={() => nav("/kiosk")} className="mb-2 text-base font-semibold text-ink underline">{t("tapToAnswer", lang)}</button>
        <Disclaimer />
      </div>
    </GradientScreen>
  );
}
