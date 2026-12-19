# Design.md: MediKiosk UI Design System & Screen Specs

> **Read this before any UI task.** This file is the single source of truth for how MediKiosk looks and moves.
> Visual direction: inspired by the "AI Health App Design & Brand Identity" Dribbble shot by uxshahid (warm coral-to-apricot gradients, white rounded cards, voice orb with karaoke transcript, timeline cards, record tiles).
> **We borrow the style, not the brand.** Never use the name "Connectome", its logo, or its screenshots. Our product is **MediKiosk** with its own mark (see §2.6). Credit the inspiration in README → Acknowledgements.

---

## 1. Design principles

0. **Laptop-first website.** MediKiosk is a website. The primary target is a laptop screen (1280–1536px wide), for both the kiosk and the doctor dashboard. The reference shots are phone mockups: use them for **style** (colour, type, cards, motion), and use the laptop layouts in §3 and §5. Phone width must still work (responsive), but it is secondary.
1. **Warm, calm, human.** Gradients go from coral at the top to soft apricot and blush at the bottom. Content sits on clean white cards.
2. **One thing per screen on the kiosk.** One question, one big answer area, one primary action.
3. **Patient's language first, icons always.** Four languages: English, हिंदी, తెలుగు, தமிழ். Every option has an icon; text is short and simple: the chosen language first, English below in smaller secondary text (or English alone when English is chosen).
4. **Big and forgiving.** Older and low-literacy patients use the kiosk (it may be a touchscreen laptop or a mouse): min target 56px (64px for primary actions), body text min 18px.
5. **Emergency must look different from the brand.** The brand is already red/orange, so the emergency state uses the **Ink** dark overlay with a pulsing red ring (§4.10), never just "more orange".
6. **The doctor side is the same brand, but denser.** Same tokens, desktop layout, scannable.

---

## 2. Design tokens

### 2.1 Brand palette (exact hex)
| Token | Hex | Use |
|---|---|---|
| `ink` | `#200C04` | Primary text, emergency overlay background, dark surfaces |
| `dark-red` | `#A72D23` | Pressed states, hero gradient deep end, doctor header accents |
| `red` | `#EA4235` | Primary buttons, active icons, selected date chip, brand mark |
| `orange` | `#FA7544` | Gradient mid, secondary accents, home tab underline |
| `apricot` | `#F89B51` | Gradient lower mid, med icon tile, progress fill |
| `blush` | `#FEF2F1` | App background under cards, chip backgrounds, subtle fills |

### 2.2 Neutrals & surfaces
| Token | Hex | Use |
|---|---|---|
| `surface` | `#FFFFFF` | Cards, modals, input bars |
| `surface-muted` | `#F6F4F2` | Timeline cards, record tiles inner, secondary buttons ("Snooze") |
| `line` | `#EDE7E3` | Dividers inside cards, input borders |
| `text-primary` | `#200C04` (ink) | Headings, body |
| `text-secondary` | `#6E6460` | Captions, subtitles ("Docs attached", "Meds") |
| `text-tertiary` | `#A39A95` | Placeholders ("Ask anything…"), disabled |
| `on-gradient` | `#FFFFFF` | Text placed directly on the gradient |
| `on-gradient-muted` | `rgba(255,255,255,0.72)` | Inactive category tabs on the gradient |

### 2.3 Accent & semantic colours
| Token | Hex | Use |
|---|---|---|
| `accent-indigo` | `#4F46E5` | Small accent pill buttons (like "Log Mood"), e.g. "Speak" on home cards |
| `accent-magenta` | `#E636C3` | Small "Call staff" pill on the doctor side |
| `info-blue` | `#4A90E2` | Lab-result icon circle in the timeline |
| `heart-red` | `#EA4235` | Doctor-visit / diagnosis icon circle |
| `med-orange` | `#F89B51` | Medication icon circle |
| `triage-emergency` | `#D92D20` | Emergency badge, pulse ring |
| `triage-urgent` | `#F79009` | Urgent badge |
| `triage-routine` | `#12B76A` | Routine badge |
| `success` | `#12B76A` | "Confirmed", approved states |

### 2.4 Gradients
```css
--grad-hero:   linear-gradient(180deg, #F5504A 0%, #FA7544 34%, #F89B51 62%, #FCDDB8 88%, #FEF2F1 100%);
--grad-screen: linear-gradient(180deg, #FA6345 0%, #FA8A4A 22%, #F8B072 42%, #FDEBDD 60%, #FEF2F1 100%);
--grad-voice:  linear-gradient(170deg, #F5504A 0%, #F98A3E 38%, #F7B567 70%, #FBE6CF 100%);
--grad-card-warm: linear-gradient(180deg, #FFE3D2 0%, #FFFFFF 45%);   /* top of modal cards (question card) */
--grad-icon-med:  linear-gradient(145deg, #F5504A 0%, #F89B51 100%);  /* pill icon tile */
--grad-ink:    linear-gradient(180deg, #3A1408 0%, #200C04 100%);      /* emergency overlay */
```
- **Grain:** add a very subtle noise overlay (2–3% opacity PNG or SVG `feTurbulence`) on gradient screens to match the soft printed feel. Optional; drop it if it slows the build.
- **Concentric rings:** voice and reminder screens show faint white circles (`rgba(255,255,255,0.18)`, 1px) centred behind the focus element.

### 2.5 Typography
| Role | Font | Size / line-height | Weight | Tracking |
|---|---|---|---|---|
| Display (greeting) | Inter | 40 / 44 (kiosk), 34 / 40 (phone) | 600 | -0.02em |
| H1 screen title ("Calendar") | Inter | 28 / 34 | 600 | -0.01em |
| Question (big card question) | Inter | 34 / 40 | 700 | -0.02em |
| Card title | Inter | 20 / 26 | 600 | -0.01em |
| Body | Inter | 18 / 27 kiosk, 16 / 24 doctor | 400 | 0 |
| Caption / label ("State of mood") | Inter | 14 / 20 | 500 | 0 |
| Tab (category tabs) | Inter | 17 / 22 | 500 (active 600) | 0 |
| Chip text | Inter | 13 / 16 | 500 | 0 |
| Devanagari / Telugu / Tamil (all sizes) | Noto Sans Devanagari / Noto Sans Telugu / Noto Sans Tamil | same size (Tamil: one step smaller for long words), line-height ×1.2 | match | 0 |
| Brand serif (wordmark, narrative quotes, PPT headings) | Noto Serif | 24–48 | 600 | -0.01em |

- **Why Inter and not SF Pro:** SF Pro's licence limits it to Apple platforms. Inter is the closest open font. The font stack still shows SF on Apple devices: `font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans Devanagari", "Noto Sans Telugu", "Noto Sans Tamil", sans-serif;`
- Load Inter, Noto Sans Devanagari, Noto Sans Telugu, Noto Sans Tamil and Noto Serif from Google Fonts with `display=swap`.

### 2.6 Brand mark (our own)
- Name: **MediKiosk**. The wordmark uses Noto Serif 600 in `ink` on light backgrounds and white on the gradient.
- Mark: an original, simple geometric symbol: a rounded medical cross whose right arm ends in a small circle (a "speech dot"), meaning *care + voice*. Single colour `red` on white, or white on `red`. Draw it as a 24×24 inline SVG component `<Logo />`. **Do not imitate the Connectome blob mark.**
- App icon / favicon: the mark in white on a `red` rounded square (radius 22%).

### 2.7 Spacing, radius, elevation
- Spacing scale (px): 4, 8, 12, 16, 20, 24, 32, 40, 56. Screen side padding: 20 (phone), 32 (tablet kiosk), 40 (desktop doctor).
- Card gap: 12 (phone), 16 (tablet/desktop).
- Radius: `card` 22px · `card-lg` (modal question card) 32px · `tile` (icon tile) 16px · `pill` 999px · `cta` 22px (tall primary button) · `input-bar` 22px · `phone-frame` n/a.
- Shadows:
  ```css
  --shadow-card: 0 1px 2px rgba(32,12,4,0.04), 0 8px 24px rgba(32,12,4,0.06);
  --shadow-float: 0 12px 32px rgba(32,12,4,0.14);   /* modal cards, action sheet, FAB */
  --shadow-cta: 0 8px 20px rgba(234,66,53,0.32);     /* red primary CTA */
  ```
- Cards on the gradient have **no border**. Cards on `blush` may have a 1px `line` border at 60% opacity.

### 2.8 Contrast rules (must pass)
- White text is allowed only on `red` or darker, at ≥ 20px semibold, or on the top 35% of the gradients (coral zone). Never put white text on the `apricot` or blush zones; use `ink` there.
- Body text is always `ink` on white cards. Secondary text `#6E6460` on white passes AA.

### 2.9 Iconography
- **lucide-react** line icons, stroke 1.75, size 20 (inline), 24 (tiles), 28 (kiosk options).
- Icon-in-circle (timeline): a 36px circle filled with the semantic colour and a white 18px icon.
- Icon tile (meds card): 64px rounded square (`tile` radius) with `--grad-icon-med` and a white 28px icon.
- Symptom icons for the kiosk can be lucide icons or emoji at 40px; pick one style and stay consistent across all options.

### 2.10 Motion
Use the `motion` (Framer Motion) package. Respect `prefers-reduced-motion` (disable pulses and loops).
| Element | Animation |
|---|---|
| Card enter | opacity 0→1, y 16→0, 280ms `easeOut`, list stagger 60ms |
| Screen change (kiosk) | slide x 24→0 + fade, 260ms |
| Tab / segmented switch | the active pill slides with `layoutId`, spring (stiffness 500, damping 40) |
| Voice orb | 3 concentric rings scale 1→1.7, opacity 0.35→0, 2.4s loop, staggered 0.8s; core orb breathes scale 1↔1.04 |
| Waveform | 24–32 vertical bars whose heights follow the mic `AnalyserNode` RMS (real audio-reactive), 60fps, bar radius full |
| Karaoke transcript | current line ink 100%; previous lines fade to 35% and move up; mask-image fades top and bottom edges |
| Button press | scale 0.97, 120ms |
| Slide-to-confirm ("Took" style) | knob drags along a pill; at 80% it snaps and confirms |
| Emergency overlay | fades in 200ms; red ring pulses scale 1→1.25, 1.2s loop; one short vibration (`navigator.vibrate(200)`) if available |

---

## 3. Layout & breakpoints (laptop-first)
| Surface | Width | Layout |
|---|---|---|
| **Laptop (primary)** | **1280–1536** | Kiosk uses the three laptop patterns below; doctor uses top bar + max-1280 content in two columns |
| Large desktop | ≥1600 | same layouts, content max-width capped (kiosk 1440, doctor 1440), gradient stays full-bleed |
| Small laptop / tablet landscape | 1024–1279 | same patterns, split ratio 40/60, card grid drops from 3 to 2 columns |
| Tablet portrait / phone | <1024 | patterns collapse to the phone look from the references: gradient top band (220px) + single column of cards |

**Kiosk laptop patterns**
- **L1 Split** (welcome, question flow, scan): left panel **42%** = full-height `GradientScreen` (logo, greeting or step title, vertical stepper, mini orb); right panel **58%** = `blush` background with content centred, max-width 680.
- **L2 Dashboard** (home): gradient band 320px tall across the full width; content container max-width 1200 overlaps the band by 96px; 12-column grid, card gap 20.
- **L3 Stage** (voice, done, emergency): full-screen gradient (or ink for emergency), one centred stage max-width 880.

- Never show a fake phone frame or status bar; those exist only in the mockups.
- Use `100dvh` heights so nothing hides behind browser bars; no page should need scrolling on a 1366×768 laptop except the doctor patient page.
- Safe-area padding on mobile: `env(safe-area-inset-*)`.

---

## 4. Components (build these first, in `frontend/src/components/ui/`)

Each component is a small React + Tailwind file. Props are listed; keep variants exactly as named.

### 4.1 `GradientScreen`
Full-height wrapper. Props: `variant: "hero" | "screen" | "voice"`, `rings?: boolean`, `grain?: boolean`, `children`. Applies the gradient, optional concentric rings centred at 35% height, safe-area padding.

### 4.2 `Card`
White surface, `card` radius, `--shadow-card`, padding 20 (kiosk 24). Props: `label?` (small caption top-left, `text-secondary` 14/500, like "Appointment"), `action?` (top-right slot, usually a round "+" `IconButton`), `tone: "default" | "muted" | "warm"` (warm = `--grad-card-warm`), `onClick?` (adds press scale).

### 4.3 `PillButton`
Variants:
- `primary`: `red` background, white text, height 64 kiosk / 48 doctor, `cta` radius, `--shadow-cta`, optional leading icon (like the "My brain goes" button).
- `secondary`: `surface-muted` background, ink text (like "Snooze", "Email", "Message").
- `accent`: small pill, height 32, padding 14, `accent-indigo` or `accent-magenta` background, white 13/600 text (like "Log Mood", "Call").
- `chip`: height 32, `surface-muted` or white, ink 13/500 (like "Check-in").
- `ghost-light`: white text on the gradient, 15% white background.
Props: `variant`, `size: "sm" | "md" | "lg"`, `icon?`, `loading?`, `fullWidth?`.

### 4.4 `IconButton`
Round 40px (kiosk 48px) button. Variants: `light` (white 24% background on the gradient, white icon, like the bell and back buttons), `card` (`surface-muted` background, ink icon, like the "+" inside cards), `danger` (red background, white icon, like the pause/stop button).

### 4.5 `CategoryTabs`
A horizontally scrolling row of text tabs on the gradient (like "All · Insights · Meds · Todo list · Appointment"). Active: white 600; inactive: `on-gradient-muted` 500. No underline; the active tab is just brighter and bolder. Fades at the right edge.

### 4.6 `SegmentedControl`
Two or three options inside a pill track (`rgba(255,255,255,0.35)` track on the gradient, or `surface-muted` on white). The active option is a white pill with ink 600 text and a subtle shadow, animated with `layoutId` (like "Calendar | Timeline", "General | Medical | Lifestyle").

### 4.7 `AskBar`
Bottom input bar (like "Ask anything about your health?"): a white `input-bar`-radius field (height 56, placeholder `text-tertiary`) plus a separate 56px white rounded-square button holding the `VoiceOrbMini` (a small gradient sphere `#F5504A→#F89B51` with a soft highlight). On the kiosk the placeholder reads "अपनी तकलीफ़ बताइए… / Tell us your problem…" and tapping the orb opens the Voice screen.

### 4.8 `VoiceOrb`, `Waveform`, `Transcript`
- `VoiceOrb`: a 120px white-tinted circle (`rgba(255,255,255,0.28)` with an inner 88px `rgba(255,255,255,0.35)`) holding a white 44px mic icon, with the ring animation from §2.10. States: `idle | listening | thinking | speaking` (thinking = slow rotate shimmer; speaking = rings pulse to the TTS audio level).
- `Waveform`: horizontal bars (white 70% on the gradient, ink on white) reacting to the live mic level.
- `Transcript`: a karaoke-style stack. The assistant's current question is ink 600 at 24px (kiosk 28px), centred; the patient's transcribed reply appears below in `text-secondary`; older lines fade up.

### 4.9 `QuestionCard` (modal card, like "State of mood")
Centred card, `card-lg` radius, `--grad-card-warm` background, `--shadow-float`, padding 28. Layout top to bottom:
1. Header row: label "प्रश्न 4 / 12 · Question 4 of 12" (14/500 secondary) + round close `IconButton card`.
2. Line icon 48px, stroke 1.5, ink, centred (an icon per question type: map-pin for site, clock for onset, activity for character…).
3. The question: Hindi line (34/700 ink) and English line under it (18/500 secondary), centred.
4. The answer area (one of: `IconGrid`, `BodyMap`, `PainScale`, yes/no `PillButton`s, number pad, text field).
5. `PillButton primary lg fullWidth` with a leading icon: "आगे बढ़ें · Next".
A `ProgressBar` (4px, `apricot` fill on 30% white track) sits above the card, at the top of the screen.

### 4.10 `RedFlagOverlay` (emergency)
Full-screen `--grad-ink` overlay (deliberately **not** the warm gradient). Centre: a 140px `triage-emergency` circle with a white siren/alert icon and two pulsing rings. Text in white: "स्टाफ को बुलाया गया" (40/700) · "Staff has been alerted" (20/500, 80% white). The list of detected reasons sits in white 10%-opacity chips. Normally staff acknowledge from the dashboard (the alert card). As a fallback, the overlay has `PillButton secondary lg` "Staff: Acknowledge" at the bottom, which needs a 1s long-press so a patient can't dismiss it by accident. For `self_harm`, add a white card: "Tele-MANAS: 14416 (free, 24×7)".
- **Spoken:** on open, play the pre-rendered instruction in the patient's language ("Please stay here. Staff have been alerted and are coming to help you."), with a replay button.
- **Staff acknowledged state:** when the dashboard acknowledges the alert, the circle turns `success` green with a walking-person icon and the text changes to "स्टाफ आ रहे हैं · Staff is coming" (in the patient's language), spoken once.

### 4.11 `MedCard` (like the "Methimazole – 15mg" reminder card)
White card, `card` radius, `--shadow-float`. Left: a 64px `--grad-icon-med` tile with a white pill icon. Middle: name + strength (20/700 ink), "Prescription · OD (once daily)" (15/500 secondary), timing in `red` (18/600), e.g. "सुबह · Morning". Top-right chip: "From scan" (red text on `blush`). Bottom row: a slide-to-confirm pill "सही है · Correct" (red) + secondary "बदलें · Edit". Used on the kiosk after OCR, where the patient confirms each medicine.

### 4.12 `RecordTile` (like the Record grid)
A 2-column grid of white tiles, `card` radius, padding 16, height 120. Top-left: 24px line icon (ink). Bottom: title (17/600 ink) and count (13/500 secondary), e.g. "Medications · 3 current", "Labs · 2 abnormal" (the count turns `triage-emergency` when abnormal). Tiles: Conditions, Medications, Vitals & Severity, Labs, Allergies, Documents. A disabled tile shows "Coming soon" at 50% opacity.

### 4.13 `TimelineItem` (like Calendar → Timeline)
Row: a time or date column (15/500 ink, width 56) · a vertical 1px `line` connector with a 36px semantic icon circle (lab = `info-blue` flask, visit/diagnosis = `heart-red` heart, medicine = `med-orange` pill) · a `surface-muted` card holding the title (17/600), a subtitle (14 secondary, e.g. "Docs attached", "Meds"), a chip (e.g. "15mg" with a pill icon, or "High" in red for an abnormal lab) and a `⋮` menu on the right.

### 4.14 `DateStrip`
A white card holding the month dropdown ("December ⌄") plus a 7-day row; the selected day is a `red` rounded square (radius 8) with white text. Used on the doctor timeline to filter by visit date. Optional; cut it first if time runs short.

### 4.15 `ActionSheet` (like Appointment book / Meds reminder / Add to to-do list)
A stacked list of white cards on the gradient: a 48px tinted icon square (indigo-tinted, pink-tinted, grey-tinted) + title (18/700) + one-line description (14 secondary). The top item is fully opaque; the items below are 85% and 70% opacity (the stacked look from the mockup). Used for the kiosk "What would you like to do?" menu and the doctor "Quick actions" menu.

### 4.16 `TriageBadge`, `Chip`, `Avatar`, `Disclaimer`, `Logo`
- `TriageBadge`: pill, height 26, dot + label, background colour at 12% with text at 100% (emergency also pulses its dot).
- `Chip`: like "Upcoming" (red spinner-dot icon + red 12/500 text on white with a 1px `line` border).
- `Avatar`: an initials circle (no stock photos of people), `blush` background, `red` 600 initials.
- `Disclaimer`: 13/500 `text-secondary` centred text: "सिर्फ़ जानकारी लेने में मदद · Assists intake — not a medical diagnosis."
- `Logo`: §2.6.

---

## 5. Screens

### Kiosk (patient). Laptop-first. Routes: `/`, `/home`, `/voice`, `/kiosk`, `/scan`, `/done` (and `/language`, used only below 1024px)

**K0 · Welcome, consent and language (`/`)**: pattern L1. On laptop, language choice sits on this screen (no separate page). Four language cards in one row (each 140px tall: native script 32/700 + English name 14 secondary + a small speaker icon). Hovering or tapping a card plays its name aloud; the selected card gets a 2px `red` border. All screen text switches language immediately.
```
┌──────────── gradient panel 42% ────────────┬──────────────── blush panel 58% ────────────────┐
│ [Logo] MediKiosk                 19 Dec ⌄  │                                                  │
│                                            │   ┌ Card label "आपकी सहमति · Your consent" ───┐  │
│ नमस्ते 🙏                    ← Display 48   │   │ 🩺 हम आपकी तकलीफ़ के बारे में पूछेंगे        │  │
│ आपका स्वागत है                              │   │ 🔒 सिर्फ़ आपके डॉक्टर देखेंगे                 │  │
│ Welcome to the OPD help desk  ← 20/500 85% │   │ 🗑 24 घंटे में मिटा दी जाएगी · withdraw anytime│  │
│                                            │   │ [☐ मैं सहमत हूँ · I agree]                   │  │
│        ( VoiceOrbMini idle + rings )       │   └──────────────────────────────────────────────┘  │
│                                            │   भाषा चुनें · Choose language                      │
│  ① बताइए  ② पर्चा दिखाइए  ③ डॉक्टर से मिलिए   │   [ हिंदी ] [ తెలుగు ] [ தமிழ் ] [ English ] ← 4 cards│
│    Tell     Show prescription  Meet doctor │   [ PillButton primary lg: शुरू करें · Start ]       │
│                                            │   Disclaimer                                        │
└────────────────────────────────────────────┴──────────────────────────────────────────────────┘
```

**K2 · Home (`/home`)**: pattern L2 (main reference: the dashboard mockup, widened).
```
╔══════════════════════ gradient band 320px, full width ══════════════════════════════════╗
║ [Logo]  [Avatar ?] Token OPD-042 ⌄                                    [help] [IconButton]   ║
║ नमस्ते! आज आपको क्या तकलीफ़ है?                 ← Display 48 white                        ║
║ CategoryTabs: सभी · बोलें · लक्षण · पर्चा · रिपोर्ट                                       ║
╚══════════════════════════════════════════════════════════════════════════════════════════╝
   ┌ Card "बोलकर बताएं" ─────┐ ┌ Card "पर्चा स्कैन करें" ─┐ ┌ Card "पहली बार आए हैं?" ─┐   ← 3 cols
   │ अपनी तकलीफ़ बोलकर बताइए   │ │ पुराना पर्चा या रिपोर्ट    │ │ हम मदद करेंगे            │
   │ [accent 🎤 बोलें]         │ │ [accent स्कैन] [chip बाद में]│ │ [chip स्टाफ को बुलाएं]   │
   └──────────────────────────┘ └──────────────────────────┘ └──────────────────────────┘
   ┌ Card "आम लक्षण · Common symptoms" (span 8 cols) ────────┐ ┌ quick cards (span 4) ────┐
   │ 4×2 grid of symptom tiles: बुखार खांसी दर्द सांस           │ │ "दवाइयाँ जोड़ें"     [+]  │
   │ उल्टी दस्त चक्कर चोट  (icon 40 + Hindi + English)         │ │ "रिपोर्ट जोड़ें"     [+]  │
   └──────────────────────────────────────────────────────────┘ └──────────────────────────┘
          AskBar (max 880, centred, sticky bottom): "अपनी तकलीफ़ बताइए…"  [orb]
          Disclaimer
```
Tapping a symptom tile starts the question flow with that chief complaint already filled in.

**K3 · Voice intake (`/voice`)**: pattern L3 (main reference: the voice screen mockup).
```
                         ( VoiceOrb 160px, listening, rings )
          ||||||||||||| waveform 720px wide, behind the orb |||||||||||||

                 (faded previous line)
                 दर्द कब से है?                     ← current question 40/600 ink, centred
                 Since when do you have the pain?  ← 20/500 secondary
                 "do din se, seene mein…"          ← live transcript 22/500

        ┌──────── floating control bar 560px, white, radius pill, shadow-float ────────┐
        │ [✕ close]          ~~~~~~~~ live waveform ~~~~~~~~          [❚❚ red / ■]       │
        └──────────────────────────────────────────────────────────────────────────────┘
        "टैप से जवाब दें · Answer by tapping"  (link to K4)        top-left: mini stepper 4/12
```
Flow: TTS speaks the question → orb `listening` → patient speaks → transcript → chips "सही है? [हाँ · Yes] [दोबारा बोलें · Speak again]" → next question. Space bar = push-to-talk on laptops.

**K4 · Question flow (`/kiosk`)**: pattern L1.
- Left gradient panel: logo; "प्रश्न 4 / 12" (white 600); a **vertical stepper** of the SOCRATES steps in Hindi + English (done = white check, current = white pill with ink text, upcoming = 60% white); at the bottom a `VoiceOrbMini` + white ghost button "बोलकर जवाब दें · Answer by voice".
- Right blush panel: `QuestionCard` (680 wide) with the `ProgressBar` above it.
- Site → `BodyMap`: front-view SVG 440px tall inside the card, regions fill `red` at 85% when clicked, a label chip names the region (Hindi + English). Smooth rounded region shapes, no anatomical detail.
- Character → `IconGrid`: 3 columns of 150px white tiles (icon 40 + Hindi 18/600 + English 14 secondary); selected = 2px `red` border + `blush` fill + check badge. Number keys 1–9 select tiles on laptops.
- Severity → `PainScale`: 11 round buttons 0–10 across the card on a gradient track `triage-routine` → `triage-urgent` → `triage-emergency`, with original simple line faces above 0, 3, 5, 7, 10 (**not** Wong-Baker art); the selected value grows to 64px.
- Yes/No → two `PillButton`s side by side with check / cross icons. Enter = Next.

**K5 · Scan (`/scan`)**: pattern L1, right panel in two columns.
- Left column: upload card (`card-lg`): a large dashed drag-and-drop zone "पर्चा यहाँ डालें · Drop prescription photo here" + buttons "फ़ाइल चुनें · Choose file" and "वेबकैम · Use webcam" (laptop webcam capture with corner guides and a round red shutter). On phones the camera opens directly.
- Right column: a "thinking" state (`VoiceOrb thinking` small + "पढ़ रहे हैं… · Reading…"), then the list of `MedCard`s (one per medicine) and a "Lab values" card with abnormal values in `triage-emergency` with ↑/↓.
- Footer: `PillButton primary` "सब सही है · All correct".

**K6 · Emergency**: `RedFlagOverlay` (§4.10) over any kiosk screen, full viewport.

**K7 · Done (`/done`)**: pattern L3 with rings. A large white card (max 640): check animation, "धन्यवाद! · Thank you!", "आपकी जानकारी डॉक्टर को भेज दी गई है · Your details have been sent to the doctor", token "OPD-042" (72/700 `red`), "कृपया इंतज़ार करें · Please wait to be called". Auto-returns to K0 after 20s.

**Below 1024px (phone / tablet portrait):** every screen collapses to the phone look from the reference shots: gradient top band with the greeting or step title, then one column of cards; `/language` becomes its own screen; the voice control bar spans the width.

### Doctor. Laptop (1280–1536). Routes: `/doctor`, `/doctor/:id`

**D1 · Queue (`/doctor`)**: page background `blush`; top band 200px tall with `--grad-screen` and white text:
```
[Logo MediKiosk · OPD]            [SegmentedControl: Today | All]        [Avatar Dr.]
सुप्रभात, Dr. Sharma — 3 patients waiting · 1 emergency          ← H1 white
CategoryTabs: All · Emergency · Waiting · Approved
────────── content (cards overlap the band by 48px) ──────────
┌ Card row ────────────────────────────────────────────────────────────────────────┐
│ [TriageBadge EMERGENCY pulsing] Lakshmi Devi · 61 F · "Severe chest pain, can't breathe" │
│ token OPD-042 · 09:41 · chips: [Severity 9/10] [2 docs]          [accent magenta Call] [Open →] │
└──────────────────────────────────────────────────────────────────────────────────┘
(rows sorted: emergency → urgent → routine, auto-refresh 5s, new rows animate in)
```
**Staff alert (real-time, CH-17 deliverable):** on an emergency event from `/api/alerts/stream`:
1. A toast slides down from the top: `--grad-ink` background, white text, pulsing `triage-emergency` dot: "🚨 EMERGENCY · Lakshmi Devi · Token OPD-042 · Kiosk 03 · [View]". A chime plays (repeats every 10s until acknowledged).
2. An **Alert card** pins to the top of the queue (ink card, white text, red left bar 6px):
   | Patient | Lakshmi Devi, 61 F |
   | Token / Location | OPD-042 · Kiosk 03 |
   | Reported symptoms | Severe chest pain, breathing difficulty (patient's words quoted in Hindi) |
   | Priority | 🔴 Immediate assessment |
   | Status | Awaiting staff acknowledgement → Acknowledged by <name> (time) → Resolved |
   Buttons: `PillButton primary` "Acknowledge" (turns into "Resolve" afterwards) + `secondary` "Open patient".
3. The browser tab title flashes "🚨 EMERGENCY" until acknowledged.
```
```

**D2 · Patient (`/doctor/:id`)**: header like the doctor-profile mockup (gradient band, back `IconButton light`, `Avatar` initials, name 28/600 white, "61 · Female · Token OPD-042", `TriageBadge`, an "Edit" ghost-light pill on the right). Below that, a two-column layout:
- **Left (60%)**: `SegmentedControl`: Summary | Documents | Timeline | AYUSH
  - *Summary*: a header row of facts (Language · Duration · Severity · Review status "Pending physician assessment" / "Approved"), then Cards titled "Chief complaint" (with the patient's own words quoted in their language), "History (SOCRATES)" (8 labelled rows, each editable inline: click to edit, Enter to save), "Red flags" (red-tinted card), "Allergies", "Past history", "Narrative" (narrative text in **Noto Serif** 18/28 for a "clinical note" feel), and "Clinical observations" (a large empty textarea for the doctor, saved with the summary and included in FHIR).
  - *Documents* (`DocumentReview`): one card per scanned document. Inside: **original image on the left** (zoomable, 50%) and the **extracted data on the right** as a table (medicines: name, dose, frequency; labs: test, value, unit, range, flag). Uncertain fields have an amber (`triage-urgent` 15%) background, a "?" icon and "Unclear handwriting: please verify"; the image shows matching boxes when bbox data exists (P2). Each row: click to edit, then "✓ Verify" (`success` chip). Corrected values show the old value struck through in tertiary text. A small "Edited by doctor · 10:42" line logs changes.
  - *Timeline*: optional `DateStrip` + a list of `TimelineItem`s (uncertain items carry an amber "Unverified" chip).
  - *AYUSH*: rows for Vaya, Pramana (BMI), Ahara Shakti, Vyayama Shakti, Satmya, Prakriti (indicative); a muted card listing "For physician examination: Sara, Samhanana, Sattva, Vikriti".
- **Right (40%)**: the `RecordTile` grid (Conditions, Medications, Vitals & Severity, Labs, Allergies, Documents). Clicking a tile scrolls to its section or opens a drawer.
- **Sticky bottom action bar** (like Email / Message / Call): `PillButton secondary` "Download FHIR" · `secondary` "Print" · `primary` "Approve summary". After approval the primary button turns `success` with a check and the label "Approved".
- **FHIR badge**: next to "Download FHIR", a small chip "FHIR R4 ✓ valid" (`success`) or "FHIR: 2 issues" (`triage-urgent`), from `/api/fhir/{id}/validate`.
- **Print view**: plain white, ink text, logo top-left, no gradients or shadows, one A4 page.

---

## 6. Copy & language rules
- Pattern: Hindi line first (larger), English second (smaller, secondary). On the doctor side, English first.
- Keep Hindi simple and spoken (बुखार, not ज्वर; दर्द, not पीड़ा). Use "आप" (formal you) always.
- Key strings:
  | Key | Hindi | English |
  |---|---|---|
  | greet | नमस्ते! | Hello! |
  | ask_problem | आज आपको क्या तकलीफ़ है? | What is troubling you today? |
  | listening | बोलिए, हम सुन रहे हैं… | Go ahead, we're listening… |
  | where_pain | दर्द कहाँ है? | Where is the pain? |
  | since_when | यह कब से है? | Since when? |
  | confirm | सही है? | Is this right? |
  | next | आगे बढ़ें | Next |
  | staff_alerted | स्टाफ को बुलाया गया | Staff has been alerted |
  | reading | पढ़ रहे हैं… | Reading… |
  | sent | आपकी जानकारी डॉक्टर को भेज दी गई है | Your details have been sent to the doctor |
  | wait | कृपया इंतज़ार करें | Please wait to be called |
- Store all strings in `frontend/src/i18n/strings.ts` as `{ key: { en, hi, te, ta } }` (the table above shows hi/en; Kiro writes te/ta, and a native-speaker teammate checks them). Never hardcode text in components.
- Add strings: `stay_here` (spoken emergency instruction), `staff_coming`, `unclear_handwriting`, `choose_language`, and the 12 symptom names.

---

## 7. Implementation notes for the coding agent
1. **Tokens first.** Put the CSS variables (§2) in `src/styles/tokens.css`. With Tailwind v4, map them in an `@theme` block (`--color-ink`, `--color-red`, `--radius-card`, …); with Tailwind v3, map them in `tailwind.config.ts → theme.extend`. Components use only token classes, never raw hex.
2. **Build order:** tokens → `GradientScreen`, `Card`, `PillButton`, `IconButton` → `QuestionCard`, `ProgressBar`, `IconGrid`, `PainScale`, `BodyMap` → `RedFlagOverlay` → `VoiceOrb`/`Waveform`/`Transcript` → `MedCard` → doctor components (`RecordTile`, `TimelineItem`, `TriageBadge`, `SegmentedControl`) → the optional extras (`DateStrip`, grain, `ActionSheet`).
3. Dependencies: `lucide-react`, `motion`, plus fonts. Nothing else is needed for the UI.
4. Create a `/styleguide` route that renders every component and state. It's the fastest way to check the look, and a nice extra to show judges.
5. **Cut order if behind:** grain → `DateStrip` → `ActionSheet` → karaoke fade-up (keep a simple current-question text) → audio-reactive waveform (use a CSS loop animation instead). **Never cut:** the gradient and card look, `QuestionCard`, `RedFlagOverlay`, `MedCard`, the doctor Summary and `RecordTile`s.
6. Accessibility: every icon-only button has an `aria-label` in both languages; focus rings are a 2px `red` outline offset 2px; never rely on colour alone (triage badges also have text).
