# Design references

Style inspiration: "AI Health App Design & Brand Identity | Connectome" by uxshahid on Dribbble
(https://dribbble.com/shots/27960297-AI-Health-App-Design-Brand-Identity-Connectome).
**These are phone mockups. MediKiosk is a laptop-first website:** take colour, type, cards, icons and motion from here, and take the layouts from docs/Design.md §3 and §5.
We copy the **visual style only**. Never use the Connectome name, logo or these images inside the app.
Credit the shot in README → Acknowledgements. Full specs: docs/Design.md.

| File | What it shows | Use it for (Design.md section) |
|---|---|---|
| 01_home_dashboard.png | Coral→apricot gradient, big greeting, category tabs, white cards with small accent pills, quick-action cards, "Ask anything" bar with orb, bottom nav | K2 Home; `GradientScreen`, `Card`, `CategoryTabs`, `AskBar`, `PillButton accent` |
| 02_voice_panel_and_question_card.png | Voice panel (mic orb, waveform, karaoke transcript); "How are you feeling now?" modal card with a big red CTA | K3 Voice; `QuestionCard` |
| 03_timeline_calendar.png | Calendar/Timeline segmented control, date strip, timeline items with coloured icon circles and chips | D2 Timeline; `SegmentedControl`, `DateStrip`, `TimelineItem` |
| 04_med_card_and_record_grid.png | Meds reminder card (gradient pill tile, red time, slide-to-confirm + Snooze); Record screen grid of tiles | K5 `MedCard`; D2 `RecordTile` grid |
| 05_voice_screen_phone.png | Full voice screen: orb at top, karaoke transcript, bottom bar (close, waveform, red pause) | K3 Voice layout |
| 06_brand_palette_typography.png | Palette #200C04 #A72D23 #EA4235 #FA7544 #F89B51 #FEF2F1; sans primary + Noto Serif secondary | §2 Tokens (we use Inter instead of SF Pro) |
| 07_profile_actionsheet_appicon.png | Profile page with gradient header and Email/Message/Call action bar; stacked action-sheet cards; app icon on a dock | D2 header + sticky action bar; `ActionSheet`; app icon style (our own mark) |
