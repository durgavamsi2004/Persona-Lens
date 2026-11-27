export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ['"Inter Variable"', "Inter", "system-ui", "sans-serif"] },
      colors: {
        nav: { DEFAULT: "var(--bg-rail)", 2: "var(--bg-surface-2)", line: "var(--border-subtle)" },
        brand: {
          50: "rgb(var(--accent-subtle-rgb) / <alpha-value>)",
          100: "rgb(var(--accent-subtle-rgb) / <alpha-value>)",
          200: "rgb(var(--accent-border-rgb) / <alpha-value>)",
          500: "rgb(var(--accent-rgb) / <alpha-value>)",
          600: "rgb(var(--accent-hover-rgb) / <alpha-value>)",
          700: "rgb(var(--accent-text-rgb) / <alpha-value>)",
        },
        surface: "var(--bg-canvas)",
        line: "var(--border-subtle)",
        ink: { DEFAULT: "var(--text-primary)", 2: "var(--text-secondary)", 3: "var(--text-muted)" },
        sev: { crit: "var(--sev-critical)", high: "var(--sev-high)", med: "var(--sev-medium)", low: "var(--sev-low)" },
        ok: { DEFAULT: "var(--out-complete)", bg: "var(--out-complete-bg)" },
      },
      boxShadow: {
        card: "var(--shadow-card)",
        pop: "var(--shadow-pop)",
      },
      keyframes: {
        rise: { from: { opacity: 0, transform: "translateY(6px)" }, to: { opacity: 1, transform: "none" } },
        slide: { from: { transform: "translateX(24px)", opacity: 0 }, to: { transform: "none", opacity: 1 } },
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
      },
      animation: { rise: "rise .35s ease-out both", slide: "slide .22s ease-out both", shimmer: "shimmer 1.6s linear infinite" },
    },
  },
};
