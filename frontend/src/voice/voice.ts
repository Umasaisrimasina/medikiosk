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
