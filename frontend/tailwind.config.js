/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "#F6F3EE",
          dim:     "#ECE7DC",
          deep:    "#E3DDD0",
        },
        ink: {
          DEFAULT: "#0F1419",
          muted:   "#5C6168",
          soft:    "#8B8680",
          hair:    "#D8D1C4",
        },
        press: {
          red:  "#D7263D",
          dark: "#A61028",
        },
        // Keep brand-500 for legacy imports from other pages
        brand: {
          50:  "#FCEBED",
          100: "#F8D4D9",
          500: "#D7263D",
          600: "#B21A2E",
          700: "#8E1424",
          900: "#0F1419",
        },
      },
      fontFamily: {
        display: ["Fraunces", "Georgia", "serif"],
        sans:    ["Space Grotesk", "Inter", "system-ui", "sans-serif"],
        mono:    ["JetBrains Mono", "Menlo", "monospace"],
      },
      letterSpacing: {
        tightest: "-0.04em",
      },
    },
  },
  plugins: [],
};
