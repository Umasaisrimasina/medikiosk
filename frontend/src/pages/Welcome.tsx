import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Lock, Stethoscope, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { KioskSplit } from "../components/KioskSplit";
import { LanguageCards } from "../components/LanguageCards";
import { Stepper } from "../components/Stepper";
import { Card } from "../components/ui/Card";
import { Disclaimer } from "../components/ui/Disclaimer";
import { Logo } from "../components/ui/Logo";
import { PillButton } from "../components/ui/PillButton";
import { VoiceOrb } from "../components/ui/VoiceOrb";
import { useLang } from "../LangContext";
import { t, type StringKey } from "../i18n/strings";

/** K0: consent (DPDP-aligned wording) plus four spoken language cards, then Start creates the session. */
export default function Welcome() {
  const { lang, setSession } = useLang();
  const nav = useNavigate();
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(false);

  const start = async () => {
    if (!agreed) { setTick(true); return; }
    setBusy(true); setError(false);
    try {
      const s = await api.createSession();
      await api.consent(s.session_id, true, lang);
      setSession(s.session_id, s.token);
      nav("/home");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const steps = (["step1", "step2", "step3"] as StringKey[]).map((k) => ({
    key: k, label: t(k, lang), sub: lang === "en" ? undefined : t(k, "en"),
  }));

  const left = (
    <>
      <Logo tone="white" size={32} wordmark />
      <div className="text-white">
        <h1 className="text-[40px] font-bold leading-tight kiosk:text-[48px]">{t("namaste", lang)} 🙏</h1>
        <p className="mt-2 text-2xl font-semibold">{t("welcome", lang)}</p>
        {lang !== "en" && <p className="mt-1 text-xl font-medium text-white/85">{t("welcome", "en")}</p>}
        <p className="mt-4 max-w-md text-base text-white/80">{t("tagline", lang)}</p>
      </div>
      <div className="hidden flex-1 items-center justify-center kiosk:flex"><VoiceOrb state="idle" size={120} /></div>
      <div className="hidden kiosk:block"><Stepper steps={steps} current={-1} /></div>
    </>
  );

  return (
    <KioskSplit left={left}>
      <div className="w-full max-w-[680px] space-y-4">
        <Card label={t("yourConsent", lang)}>
          <ul className="space-y-3 text-lg font-medium text-ink">
            <li className="flex items-center gap-3"><Stethoscope size={24} strokeWidth={1.5} aria-hidden />{t("consentAsk", lang)}</li>
            <li className="flex items-center gap-3"><Lock size={24} strokeWidth={1.5} aria-hidden />{t("consentSee", lang)}</li>
            <li className="flex items-center gap-3"><Trash2 size={24} strokeWidth={1.5} aria-hidden />{t("consentDelete", lang)}</li>
          </ul>
          <p className="mt-3 text-sm text-text-secondary">{t("consentBody", lang)}</p>
          <p className="mt-1 text-xs font-medium text-text-tertiary">{t("consentNote", lang)}</p>
          <label className="mt-4 flex min-h-14 cursor-pointer items-center gap-3 rounded-tile bg-surface-muted px-4 text-lg font-semibold text-ink">
            <input type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setTick(false); }}
              className="h-6 w-6 accent-[var(--red)]" />
            {t("consentAgree", lang)}{lang !== "en" && <span className="text-sm font-medium text-text-secondary">· {t("consentAgree", "en")}</span>}
          </label>
          {tick && <p role="alert" className="mt-2 text-sm font-semibold text-emergency">{t("consentTick", lang)}</p>}
        </Card>
        <p className="text-base font-semibold text-ink">{t("chooseLanguage", lang)}</p>
        <LanguageCards />
        {error && <p role="alert" className="text-sm font-semibold text-emergency">{t("errorGeneric", lang)}</p>}
        <PillButton size="lg" fullWidth loading={busy} icon={<ArrowRight size={22} aria-hidden />} onClick={start}>{t("start", lang)}</PillButton>
        <Disclaimer />
      </div>
    </KioskSplit>
  );
}
