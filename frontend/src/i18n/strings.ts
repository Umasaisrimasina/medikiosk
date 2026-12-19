/** All UI strings, { key: { en, hi, te, ta } }. Never hardcode text in components.
 *  TODO: Telugu and Tamil strings must be checked by a native-speaker teammate. */
export type Lang = "en" | "hi" | "te" | "ta";
export const LANGS: Lang[] = ["en", "hi", "te", "ta"];

type Entry = Record<Lang, string>;

export const strings = {
  appName: { en: "MediKiosk", hi: "मेडीकियोस्क", te: "మెడికియోస్క్", ta: "மெடிகியோஸ்க்" },
  tagline: {
    en: "Every patient heard. Every history organized. Every second counts.",
    hi: "हर मरीज़ की बात सुनी गई। हर इतिहास व्यवस्थित। हर पल कीमती।",
    te: "ప్రతి రోగి మాట వినబడుతుంది. ప్రతి చరిత్ర క్రమబద్ధం. ప్రతి క్షణం విలువైనది.",
    ta: "ஒவ்வொரு நோயாளியும் கேட்கப்படுகிறார். ஒவ்வொரு வரலாறும் ஒழுங்கமைக்கப்படுகிறது. ஒவ்வொரு விநாடியும் முக்கியம்.",
  },
  disclaimer: {
    en: "Assists intake — not a medical diagnosis.",
    hi: "यह केवल जानकारी जुटाने में मदद करता है — यह चिकित्सा निदान नहीं है।",
    te: "ఇది వివరాల సేకరణకు సహాయం మాత్రమే — వైద్య నిర్ధారణ కాదు.",
    ta: "இது தகவல் சேகரிக்க மட்டுமே உதவுகிறது — மருத்துவ நோயறிதல் அல்ல.",
  },
  consentTitle: {
    en: "Before we begin",
    hi: "शुरू करने से पहले",
    te: "ప్రారంభించే ముందు",
    ta: "தொடங்குவதற்கு முன்",
  },
  consentBody: {
    en: "We will ask about your health to prepare your doctor. Your answers are seen only by hospital staff and deleted after 24 hours. You can withdraw at any time.",
    hi: "डॉक्टर को तैयार करने के लिए हम आपके स्वास्थ्य के बारे में पूछेंगे। आपके उत्तर केवल अस्पताल स्टाफ देखेगा और 24 घंटे बाद हटा दिए जाएंगे। आप कभी भी वापस ले सकते हैं।",
    te: "డాక్టర్‌కు సిద్ధం చేయడానికి మేము మీ ఆరోగ్యం గురించి అడుగుతాము. మీ సమాధానాలను ఆసుపత్రి సిబ్బంది మాత్రమే చూస్తారు, 24 గంటల తర్వాత తొలగిస్తాము. మీరు ఎప్పుడైనా ఉపసంహరించుకోవచ్చు.",
    ta: "மருத்துவரைத் தயார்படுத்த உங்கள் உடல்நலம் பற்றி கேட்போம். உங்கள் பதில்களை மருத்துவமனை ஊழியர்கள் மட்டுமே பார்ப்பார்கள்; 24 மணி நேரத்திற்குப் பின் நீக்கப்படும். எப்போது வேண்டுமானாலும் திரும்பப் பெறலாம்.",
  },
  consentAgree: { en: "I agree", hi: "मैं सहमत हूँ", te: "నేను అంగీకరిస్తున్నాను", ta: "நான் ஒப்புக்கொள்கிறேன்" },
  chooseLanguage: {
    en: "Choose your language",
    hi: "अपनी भाषा चुनें",
    te: "మీ భాషను ఎంచుకోండి",
    ta: "உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்",
  },
  kioskPlaceholder: {
    en: "Questions will appear here.",
    hi: "प्रश्न यहाँ दिखाई देंगे।",
    te: "ప్రశ్నలు ఇక్కడ కనిపిస్తాయి.",
    ta: "கேள்விகள் இங்கே தோன்றும்.",
  },
  doneTitle: { en: "All done", hi: "हो गया", te: "పూర్తయింది", ta: "முடிந்தது" },
  doctorQueue: { en: "Patient queue", hi: "मरीज़ कतार", te: "రోగుల క్యూ", ta: "நோயாளர் வரிசை" },
  doctorPatient: { en: "Patient summary", hi: "मरीज़ सारांश", te: "రోగి సారాంశం", ta: "நோயாளர் சுருக்கம்" },
  continue: { en: "Continue", hi: "आगे बढ़ें", te: "కొనసాగించండి", ta: "தொடரவும்" },
} satisfies Record<string, Entry>;

export type StringKey = keyof typeof strings;

/** Look up a UI string in the given language. */
export function t(key: StringKey, lang: Lang): string {
  return strings[key][lang];
}
