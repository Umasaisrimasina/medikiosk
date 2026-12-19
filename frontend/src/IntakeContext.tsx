import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api, type IntakeNextResponse } from "./api/client";
import { useEmergency } from "./emergency/EmergencyContext";
import { useLang } from "./LangContext";

export interface Answer {
  question_id?: string;
  answer_text?: string;
  answer_value?: string | number | string[] | null;
  input_mode: "voice" | "tap" | "text";
}

interface Ctx {
  current: IntakeNextResponse | null;
  /** Fields the last answer filled (shown as "understood" chips). */
  filled: string[];
  /** How many questions the patient has answered so far. */
  answered: number;
  loading: boolean;
  error: boolean;
  /** Fetch the first question; optionally pre-fill the chief complaint (tap tile or typed text). */
  begin: (preset?: { value?: string; text?: string }) => Promise<void>;
  submit: (a: Omit<Answer, "question_id">) => Promise<void>;
  reset: () => void;
}
const IntakeCtx = createContext<Ctx | null>(null);

/** Shared intake state for the Kiosk (taps) and Voice screens: both drive POST /api/intake/next. */
export function IntakeProvider({ children }: { children: ReactNode }) {
  const { lang, sessionId } = useLang();
  const { report } = useEmergency();
  const [current, setCurrent] = useState<IntakeNextResponse | null>(null);
  const [filled, setFilled] = useState<string[]>([]);
  const [answered, setAnswered] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const busy = useRef(false);

  const reset = useCallback(() => { setCurrent(null); setFilled([]); setAnswered(0); setError(false); }, []);
  useEffect(() => { reset(); }, [sessionId, reset]);

  const call = useCallback(async (body: Answer): Promise<boolean> => {
    if (!sessionId || busy.current) return false;
    busy.current = true; setLoading(true); setError(false);
    try {
      const res = await api.intakeNext({ session_id: sessionId, lang, ...body, input_mode: body.input_mode });
      setCurrent(res); setFilled(res.filled_fields ?? []);
      report(res.red_flag);
      return true;
    } catch {
      setError(true);
      // Emergency detection must not depend on intake: triage the typed/spoken text directly.
      const text = body.answer_text ?? body.answer_value;
      if (text) { try { report(await api.triage(String(text), lang)); } catch { /* offline: nothing more to do */ } }
      return false;
    } finally {
      busy.current = false; setLoading(false);
    }
  }, [sessionId, lang, report]);

  const begin = useCallback(async (preset?: { value?: string; text?: string }) => {
    if (current && !preset) return;
    if (!(await call({ input_mode: "tap" }))) return;
    if (preset?.value || preset?.text) {
      const ok = await call({ question_id: "chief_complaint", answer_value: preset.value ?? null, answer_text: preset.text, input_mode: preset.text ? "text" : "tap" });
      if (ok) setAnswered(1);
    }
  }, [current, call]);

  const submit = useCallback(async (a: Omit<Answer, "question_id">) => {
    if (!current?.question_id) return;
    if (await call({ ...a, question_id: current.question_id })) setAnswered((n) => n + 1);
  }, [current, call]);

  return (
    <IntakeCtx.Provider value={{ current, filled, answered, loading, error, begin, submit, reset }}>{children}</IntakeCtx.Provider>
  );
}

export function useIntake(): Ctx {
  const ctx = useContext(IntakeCtx);
  if (!ctx) throw new Error("useIntake must be used inside IntakeProvider");
  return ctx;
}
