/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Brand: deep navy + bright blue accent (established for ASK Kiosk v1/v2)
        brand: {
          50:  "#EFF6FF",
          100: "#DBEAFE",
          200: "#BFDBFE",
          400: "#60A5FA",
          500: "#4D90FE",   // primary accent
          600: "#2563EB",
          700: "#1D4ED8",
          900: "#0B1228",   // deep navy
        },
        navy: {
          DEFAULT: "#0B1228",
          soft:    "#131C3A",
          line:    "#1F2A4A",
        },
        ink: {
          DEFAULT: "#0F172A",
          muted:   "#64748B",
          soft:    "#94A3B8",
          hair:    "#E2E8F0",
        },
      },
      fontFamily: {
        display: ["Inter", "system-ui", "sans-serif"],
        sans:    ["Inter", "system-ui", "sans-serif"],
        mono:    ["JetBrains Mono", "Menlo", "monospace"],
      },
      letterSpacing: {
        tightest: "-0.04em",
      },
    },
  },
  plugins: [],
};
