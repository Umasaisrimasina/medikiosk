import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "../i18n/strings";
import { MicUnavailable, startCapture, stopSpeaking, transcribe, type Capture } from "./voice";

export type ListenState = "idle" | "listening" | "thinking";

/**
 * Push-to-talk hook. Hold the button (press/release) or the space bar to talk.
 * Calls onText with the final transcript; counts consecutive failed recognitions in `failures`.
 */
export function useListener(lang: Lang, onText: (text: string) => void, opts: { spaceBar?: boolean } = {}) {
  const [state, setState] = useState<ListenState>("idle");
  const [level, setLevel] = useState(0);
  const [interim, setInterim] = useState("");
  const [failures, setFailures] = useState(0);
  const [denied, setDenied] = useState(false);
  const cap = useRef<Capture | null>(null);
  const starting = useRef(false);
  const wantStop = useRef(false);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;

  const finish = useCallback(async () => {
    const c = cap.current;
    if (!c) return;
    cap.current = null;
    setState("thinking");
    const { blob, recognised } = await c.stop();
    const text = await transcribe(blob, recognised, lang);
    setState("idle"); setInterim("");
    if (text) { setFailures(0); onTextRef.current(text); } else setFailures((n) => n + 1);
  }, [lang]);

  const start = useCallback(async () => {
    if (cap.current || starting.current) return;
    starting.current = true; wantStop.current = false;
    stopSpeaking(); setInterim("");
    try {
      cap.current = await startCapture(lang, setLevel, setInterim);
      setState("listening");
      if (wantStop.current) await finish();
    } catch (e) {
      if (e instanceof MicUnavailable) { setDenied(true); setFailures(2); }
    } finally {
      starting.current = false;
    }
  }, [lang, finish]);

  const stop = useCallback(async () => {
    wantStop.current = true;
    if (cap.current) await finish();
  }, [finish]);

  useEffect(() => {
    if (!opts.spaceBar) return;
    const isField = (t: EventTarget | null) => ["INPUT", "TEXTAREA"].includes((t as HTMLElement | null)?.tagName ?? "");
    const down = (e: KeyboardEvent) => { if (e.code === "Space" && !isField(e.target)) { e.preventDefault(); if (!e.repeat) void start(); } };
    const up = (e: KeyboardEvent) => { if (e.code === "Space" && !isField(e.target)) { e.preventDefault(); void stop(); } };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [opts.spaceBar, start, stop]);

  useEffect(() => () => { void cap.current?.stop(); cap.current = null; }, []);

  return { state, level, interim, failures, denied, start, stop, resetFailures: () => setFailures(0) };
}
