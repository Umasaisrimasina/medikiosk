/** Tailwind mapped to the design tokens in src/styles/tokens.css (Design.md section 2). */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "var(--ink)",
        "dark-red": "var(--dark-red)",
        brand: "var(--red)",
        orange: "var(--orange)",
        apricot: "var(--apricot)",
        blush: "var(--blush)",
        surface: "var(--surface)",
        "surface-muted": "var(--surface-muted)",
        line: "var(--line)",
        "text-secondary": "var(--text-secondary)",
        "text-tertiary": "var(--text-tertiary)",
        emergency: "var(--triage-emergency)",
        urgent: "var(--triage-urgent)",
        routine: "var(--triage-routine)",
      },
      borderRadius: { card: "22px", "card-lg": "32px", tile: "16px", cta: "22px" },
      boxShadow: {
        card: "var(--shadow-card)",
        float: "var(--shadow-float)",
        cta: "var(--shadow-cta)",
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI",
               "Noto Sans Devanagari", "Noto Sans Telugu", "Noto Sans Tamil", "sans-serif"],
        serif: ["Noto Serif", "serif"],
      },
    },
  },
  plugins: [],
};
