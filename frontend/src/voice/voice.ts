/** Voice helpers: spoken prompts (pre-rendered audio, then POST /api/tts, then browser speechSynthesis). */
import { api } from "../api/client";
import type { Lang } from "../i18n/strings";

/** BCP-47 locale per app language, used by speechSynthesis and SpeechRecognition. */
export const LOCALE: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", te: "te-IN", ta: "ta-IN" };

let currentAudio: HTMLAudioElement | null = null;
let currentUrl: string | null = null;

/** Stop any prompt that is currently playing. */
export function stopSpeaking(): void {
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
  if (currentUrl) { URL.revokeObjectURL(currentUrl); currentUrl = null; }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function playUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onended = () => resolve(true);
    audio.onerror = () => resolve(false);
    audio.play().catch(() => resolve(false));
  });
}

function browserSpeak(text: string, lang: Lang): Promise<boolean> {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window)) return resolve(false);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE[lang];
    u.onend = () => resolve(true);
    u.onerror = () => resolve(false);
    window.speechSynthesis.speak(u);
  });
}

/** Speak `text` in `lang`. Order: audioUrl (pre-rendered), POST /api/tts, browser TTS. Resolves when finished. */
export async function speak(text: string, lang: Lang, audioUrl?: string | null): Promise<void> {
  stopSpeaking();
  if (audioUrl && (await playUrl(audioUrl))) return;
  if (text) {
    try {
      const blob = await api.tts(text, lang);
      if (blob) {
        currentUrl = URL.createObjectURL(blob);
        if (await playUrl(currentUrl)) return;
      }
    } catch { /* fall through to browser TTS */ }
    await browserSpeak(text, lang);
  }
}

/** Minimal typing for the (vendor-prefixed) browser SpeechRecognition API. */
interface RecognitionLike {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: (() => void) | null;
  start: () => void; stop: () => void;
}
type RecognitionCtor = new () => RecognitionLike;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** A running push-to-talk capture. Call stop() to get the recorded audio and the browser's transcript. */
export interface Capture {
  stop: () => Promise<{ blob: Blob | null; recognised: string }>;
}

/** Thrown when the microphone cannot be opened (denied or missing). */
export class MicUnavailable extends Error {}

/**
 * Start capturing: getUserMedia (echo cancellation, noise suppression, auto gain) feeds a MediaRecorder
 * (sent to POST /api/stt) and, in parallel, the browser SpeechRecognition for live interim text and as fallback.
 * `onLevel` receives mic RMS 0..1; `onInterim` receives the live transcript.
 */
export async function startCapture(lang: Lang, onLevel: (v: number) => void, onInterim: (s: string) => void): Promise<Capture> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
  } catch {
    throw new MicUnavailable("microphone unavailable");
  }

  const chunks: Blob[] = [];
  const recorder = typeof MediaRecorder !== "undefined" ? new MediaRecorder(stream) : null;
  if (recorder) {
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.start();
  }

  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);
  let raf = 0;
  const tick = () => {
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4));
    raf = requestAnimationFrame(tick);
  };
  tick();

  let finalText = "";
  let interimText = "";
  let recEnded = Promise.resolve();
  const Rec = recognitionCtor();
  let rec: RecognitionLike | null = null;
  if (Rec) {
    rec = new Rec();
    rec.lang = LOCALE[lang]; rec.continuous = true; rec.interimResults = true;
    rec.onresult = (e) => {
      interimText = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += `${r[0].transcript} `; else interimText += r[0].transcript;
      }
      onInterim(`${finalText}${interimText}`.trim());
    };
    recEnded = new Promise<void>((resolve) => { if (rec) { rec.onend = () => resolve(); rec.onerror = () => resolve(); } });
    try { rec.start(); } catch { rec = null; }
  }

  return {
    stop: async () => {
      cancelAnimationFrame(raf); onLevel(0);
      rec?.stop();
      const stopped = recorder && recorder.state !== "inactive"
        ? new Promise<void>((resolve) => { recorder.onstop = () => resolve(); recorder.stop(); })
        : Promise.resolve();
      await Promise.all([stopped, Promise.race([recEnded, new Promise<void>((r) => setTimeout(r, 900))])]);
      stream.getTracks().forEach((tr) => tr.stop());
      void ctx.close();
      const blob = chunks.length ? new Blob(chunks, { type: recorder?.mimeType || "audio/webm" }) : null;
      return { blob, recognised: `${finalText}${interimText}`.trim() };
    },
  };
}

/** Final transcript: the server STT (ElevenLabs Scribe) when it returns text, else the browser recogniser's text. */
export async function transcribe(blob: Blob | null, recognised: string, lang: Lang): Promise<string> {
  if (blob && blob.size > 1000) {
    try {
      const r = await api.stt(blob, lang);
      if (r.provider === "elevenlabs" && r.text.trim()) return r.text.trim();
    } catch { /* fall back to the browser transcript */ }
  }
  return recognised.trim();
}
