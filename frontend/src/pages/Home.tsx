import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CircleHelp, FileText, Mic, Plus, ScanLine } from "lucide-react";
import { OptionIcon } from "../components/optionIcons";
import { Avatar } from "../components/ui/Avatar";
import { AskBar } from "../components/ui/AskBar";
import { CategoryTabs } from "../components/ui/CategoryTabs";
import { Card } from "../components/ui/Card";
import { Disclaimer } from "../components/ui/Disclaimer";
import { GradientScreen } from "../components/ui/GradientScreen";
import { IconButton } from "../components/ui/IconButton";
import { Logo } from "../components/ui/Logo";
import { PillButton } from "../components/ui/PillButton";
import { useIntake } from "../IntakeContext";
import { useLang } from "../LangContext";
import { t, type StringKey } from "../i18n/strings";

/** The 12 chief-complaint tiles; values match questions.json. */
const SYMPTOMS: { value: string; icon: string; key: StringKey }[] = [
  { value: "fever", icon: "thermometer", key: "symFever" }, { value: "headache", icon: "brain", key: "symHeadache" },
  { value: "vomiting", icon: "droplets", key: "symVomiting" }, { value: "breathing_difficulty", icon: "wind", key: "symBreathing" },
  { value: "chest_pain", icon: "heart-pulse", key: "symChestPain" }, { value: "leg_pain", icon: "footprints", key: "symLegPain" },
  { value: "cough", icon: "message-circle-warning", key: "symCough" }, { value: "injury", icon: "bandage", key: "symInjury" },
  { value: "cold", icon: "snowflake", key: "symCold" }, { value: "stomach_pain", icon: "circle-dot", key: "symStomachPain" },
  { value: "dizziness", icon: "rotate-3d", key: "symDizziness" }, { value: "other", icon: "ellipsis", key: "symOther" },
];
type Tab = "all" | "speak" | "symptoms" | "scan" | "reports";

/** K2: dashboard home. Gradient band, three action cards, 12-symptom grid, AskBar. */
export default function Home() {
  const { lang, sessionId, token } = useLang();
  const { begin, reset } = useIntake();
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>("all");
  const en = (k: StringKey) => (lang === "en" ? null : t(k, "en"));

  useEffect(() => { if (!sessionId) nav("/", { replace: true }); }, [sessionId, nav]);

  const startWith = async (preset?: { value?: string; text?: string }) => { reset(); nav("/kiosk"); await begin(preset); };
  const onTab = (v: Tab) => {
    setTab(v);
    if (v === "speak") nav("/voice");
    else if (v === "scan" || v === "reports") nav("/scan");
    else if (v === "symptoms") document.getElementById("symptoms")?.scrollIntoView({ behavior: "smooth" });
  };
  const tabs: { value: Tab; label: string }[] = [
    { value: "all", label: t("tabAll", lang) }, { value: "speak", label: t("tabSpeak", lang) },
    { value: "symptoms", label: t("tabSymptoms", lang) }, { value: "scan", label: t("tabScan", lang) }, { value: "reports", label: t("tabReports", lang) },
  ];

  return (
    <div className="min-h-[100dvh] bg-blush pb-28">
      <GradientScreen variant="screen" className="!min-h-0 h-[320px]">
        <div className="mx-auto max-w-[1200px] px-6 pt-5">
          <div className="flex items-center justify-between">
            <Logo tone="white" size={30} wordmark />
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 rounded-full bg-white/25 py-1 pl-1 pr-4 text-white">
                <Avatar name={token ?? "OPD"} size={32} /><span className="text-sm font-semibold">{t("token", lang)} {token}</span>
              </span>
              <IconButton variant="light" kiosk label={t("helpLabel", lang)}><CircleHelp size={22} aria-hidden /></IconButton>
            </div>
          </div>
          <h1 className="mt-8 text-[36px] font-bold leading-tight text-white kiosk:text-[48px]">
            {t("greet", lang)} {t("askProblem", lang)}
          </h1>
          {lang !== "en" && <p className="mt-1 text-lg font-medium text-white/85">{t("askProblem", "en")}</p>}
          <div className="mt-5"><CategoryTabs tabs={tabs} value={tab} onChange={onTab} /></div>
        </div>
      </GradientScreen>

      <div className="relative z-10 mx-auto -mt-24 max-w-[1200px] px-6">
        <div className="grid grid-cols-1 gap-5 kiosk:grid-cols-12">
          <div className="kiosk:col-span-4">
            <Card label={t("cardSpeakTitle", lang)} className="h-full">
              <p className="text-lg font-semibold text-ink">{t("cardSpeakBody", lang)}</p>
              <div className="mt-4"><PillButton variant="accent" icon={<Mic size={14} aria-hidden />} onClick={() => nav("/voice")}>{t("speak", lang)}</PillButton></div>
            </Card>
          </div>
          <div className="kiosk:col-span-4">
            <Card label={t("cardScanTitle", lang)} className="h-full">
              <p className="text-lg font-semibold text-ink">{t("cardScanBody", lang)}</p>
              <div className="mt-4 flex gap-2">
                <PillButton variant="accent" icon={<ScanLine size={14} aria-hidden />} onClick={() => nav("/scan")}>{t("tabScan", lang)}</PillButton>
                <PillButton variant="chip" onClick={() => startWith()}>{t("later", lang)}</PillButton>
              </div>
            </Card>
          </div>
          <div className="kiosk:col-span-4">
            <Card label={t("cardFirstTitle", lang)} className="h-full">
              <p className="text-lg font-semibold text-ink">{t("cardFirstBody", lang)}</p>
              <div className="mt-4"><PillButton variant="accent" magenta onClick={() => startWith()}>{t("start", lang)}</PillButton></div>
            </Card>
          </div>

          <div id="symptoms" className="kiosk:col-span-8">
            <Card label={`${t("commonSymptoms", lang)}${lang === "en" ? "" : ` · ${t("commonSymptoms", "en")}`}`}>
              <div className="grid grid-cols-3 gap-3 kiosk:grid-cols-4">
                {SYMPTOMS.map((s) => (
                  <button key={s.value} type="button" onClick={() => startWith({ value: s.value })}
                    className="flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-tile bg-surface-muted p-2 text-center transition hover:bg-blush active:scale-95">
                    <span className="text-ink"><OptionIcon name={s.icon} size={32} /></span>
                    <span className="text-base font-semibold leading-tight text-ink">{t(s.key, lang)}</span>
                    {en(s.key) && <span className="text-xs text-text-secondary">{en(s.key)}</span>}
                  </button>
                ))}
              </div>
            </Card>
          </div>
          <div className="flex flex-col gap-5 kiosk:col-span-4">
            {([["addMeds", ScanLine], ["addReports", FileText]] as const).map(([k, Icon]) => (
              <Card key={k} onClick={() => nav("/scan")} className="flex-1"
                action={<span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-muted text-ink"><Plus size={20} aria-hidden /></span>}>
                <span className="flex items-center gap-3 text-lg font-semibold text-ink"><Icon size={24} strokeWidth={1.5} aria-hidden />{t(k, lang)}</span>
              </Card>
            ))}
          </div>
        </div>
        <Disclaimer className="mt-6" />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-blush via-blush to-transparent px-6 pb-4 pt-6">
        <AskBar placeholder={t("askBarPlaceholder", lang)} micLabel={t("speak", lang)} onOpenVoice={() => nav("/voice")} onSubmit={(text) => startWith({ text })} />
      </div>
    </div>
  );
}
