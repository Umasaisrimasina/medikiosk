import { createContext, useContext, useState, type ReactNode } from "react";
import type { Lang } from "./i18n/strings";

interface Ctx { lang: Lang; setLang: (l: Lang) => void; sessionId: string | null; setSessionId: (id: string | null) => void }
const LangCtx = createContext<Ctx | null>(null);

/** Holds the chosen language and current session id for the whole app. */
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [sessionId, setSessionId] = useState<string | null>(null);
  return <LangCtx.Provider value={{ lang, setLang, sessionId, setSessionId }}>{children}</LangCtx.Provider>;
}

export function useLang(): Ctx {
  const ctx = useContext(LangCtx);
  if (!ctx) throw new Error("useLang must be used inside LangProvider");
  return ctx;
}
