/** @type {import('tailwindcss').Config} */
// Lumina design tokens — navy + lavender theme (lavender-white light, navy dark, lilac→pink accents).
// Every colour is a CSS variable (RGB triplet) defined in src/index.css for the light theme
// (:root) and the navy dark theme (html.dark), so one class works in both themes.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: v("background"),
        "background-alt": v("background-alt"),
        foreground: v("foreground"),
        card: { DEFAULT: v("card"), foreground: v("foreground"), alt: v("card-alt") },
        "card-foreground": v("foreground"),
        primary: { DEFAULT: v("primary"), foreground: v("primary-foreground"), soft: v("caramel") },
        secondary: { DEFAULT: v("secondary"), foreground: v("secondary-foreground") },
        muted: { DEFAULT: v("muted"), foreground: v("muted-foreground") },
        faint: v("faint"),
        accent: { DEFAULT: v("accent"), foreground: v("accent-foreground") },
        destructive: { DEFAULT: v("destructive"), foreground: v("destructive-foreground") },
        popover: { DEFAULT: v("card"), foreground: v("foreground") },
        border: v("border"),
        input: v("input"),
        ring: v("ring"),
        // Named brand shades (use sparingly, for accents and illustration)
        cream: { 50: "#ffffff", 100: "#fbf9fe", 200: "#f6f2fc", 300: "#f3eefa", 400: "#e7e0f2" },
        caramel: { DEFAULT: v("caramel"), deep: "#7c4dd6" },
        honey: { DEFAULT: v("highlight"), gold: "#fdde99" },
        espresso: { DEFAULT: "#0B0F1A", cocoa: "#161329" },
        // Kept for existing markup that referenced the old dark palette (e.g. dark:hover:bg-dark-muted)
        dark: {
          background: v("background"),
          foreground: v("foreground"),
          card: v("card"),
          "card-foreground": v("foreground"),
          muted: { DEFAULT: v("muted"), foreground: v("muted-foreground") },
          border: v("border"),
        },
      },
      fontFamily: {
        sans: ["Nunito", "Poppins", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Fraunces", "Georgia", "ui-serif", "serif"],
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        soft: "0 1px 2px rgb(var(--shadow) / 0.06), 0 8px 24px -12px rgb(var(--shadow) / 0.22)",
        lift: "0 2px 4px rgb(var(--shadow) / 0.06), 0 18px 40px -18px rgb(var(--shadow) / 0.35)",
        glow: "0 0 0 1px rgb(var(--primary) / 0.08), 0 12px 40px -12px rgb(var(--glow) / 0.55)",
      },
      backgroundImage: {
        "gradient-primary": "var(--gradient-primary)",
        "gradient-warm": "var(--gradient-warm)",
        "gradient-radial": "radial-gradient(circle, var(--tw-gradient-stops))",
      },
      animation: {
        gradient: "gradient 8s linear infinite",
        float: "float 3s ease-in-out infinite",
        "mascot-float": "mascot-float 6s ease-in-out infinite",
        "glow-breathe": "glow-breathe 6s ease-in-out infinite",
        "fade-in": "fade-in 0.5s ease-out both",
        "fade-up": "fade-up 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
        "pop-in": "pop-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both",
      },
      keyframes: {
        gradient: {
          "0%, 100%": { "background-size": "200% 200%", "background-position": "left center" },
          "50%": { "background-size": "200% 200%", "background-position": "right center" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "mascot-float": {
          "0%, 100%": { transform: "translate3d(0, 0, 0) rotate(-1deg)" },
          "50%": { transform: "translate3d(0, -14px, 0) rotate(1deg)" },
        },
        "glow-breathe": {
          "0%, 100%": { opacity: "0.55", transform: "scale(0.96)" },
          "50%": { opacity: "0.85", transform: "scale(1.04)" },
        },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "fade-up": { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
        "pop-in": { from: { opacity: "0", transform: "scale(0.97) translateY(4px)" }, to: { opacity: "1", transform: "none" } },
      },
    },
  },
  plugins: [],
};
