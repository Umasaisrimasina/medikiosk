import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { motion } from "motion/react";
import { Disclaimer } from "../components/ui/Disclaimer";
import { GradientScreen } from "../components/ui/GradientScreen";
import { Logo } from "../components/ui/Logo";
import { useLang } from "../LangContext";
import { t, type StringKey } from "../i18n/strings";

const RETURN_MS = 20000;

/** K7: thank-you card with the queue token. Returns to the welcome screen after 20 seconds. */
export default function Done() {
  const { lang, token, setSession } = useLang();
  const nav = useNavigate();
  const en = (k: StringKey) => (lang === "en" ? null : t(k, "en"));

  useEffect(() => {
    const id = setTimeout(() => { setSession(null); nav("/", { replace: true }); }, RETURN_MS);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav]);

  return (
    <GradientScreen variant="voice" rings>
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 p-6">
        <Logo tone="white" size={32} wordmark />
        <div className="w-full max-w-[640px] rounded-card-lg bg-surface p-10 text-center shadow-float">
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-success text-white">
            <Check size={44} strokeWidth={2.5} aria-hidden />
          </motion.div>
          <h1 className="mt-5 text-4xl font-bold text-ink">{t("thankYou", lang)}</h1>
          {en("thankYou") && <p className="text-lg text-text-secondary">{en("thankYou")}</p>}
          <p className="mt-4 text-xl font-medium text-ink">{t("sent", lang)}</p>
          {en("sent") && <p className="text-base text-text-secondary">{en("sent")}</p>}
          <p className="mt-6 text-sm font-medium text-text-secondary">{t("yourToken", lang)}</p>
          <p className="text-[72px] font-bold leading-none text-brand" data-testid="done-token">{token ?? "OPD-042"}</p>
          <p className="mt-6 text-xl font-semibold text-ink">{t("wait", lang)}</p>
          {en("wait") && <p className="text-base text-text-secondary">{en("wait")}</p>}
        </div>
        <div className="rounded-full bg-white/80 px-4 py-1"><Disclaimer /></div>
      </div>
    </GradientScreen>
  );
}
