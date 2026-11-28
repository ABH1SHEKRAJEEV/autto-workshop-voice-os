import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        pit: {
          black: "#0B0C0E",
          slate: "#13161B",
          elevated: "#181C23",
          muted: "#262B35",
          line: "#1C2027"
        },
        ticket: {
          ivory: "#F4F1EA",
          grey: "#9BA3B0",
          dim: "#646D7C"
        },
        signal: {
          orange: "#FF6B00",
          orangeDim: "rgba(255, 107, 0, 0.14)",
          emerald: "#10B981",
          emeraldDim: "rgba(16, 185, 129, 0.14)",
          amber: "#F59E0B",
          amberDim: "rgba(245, 158, 11, 0.14)",
          crimson: "#EF4444",
          crimsonDim: "rgba(239, 68, 68, 0.14)"
        }
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif"
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Cascadia Mono",
          "JetBrains Mono",
          "Consolas",
          "Menlo",
          "monospace"
        ]
      },
      letterSpacing: {
        plate: "0.08em"
      },
      boxShadow: {
        card: "0 1px 2px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.03)",
        activeBay:
          "0 0 0 1px rgba(255, 107, 0, 0.35), 0 0 18px rgba(255, 107, 0, 0.18)"
      },
      keyframes: {
        ringPulse: {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(255, 107, 0, 0.45)" },
          "50%": { boxShadow: "0 0 0 5px rgba(255, 107, 0, 0)" }
        },
        stampLock: {
          "0%": { transform: "scale(1.12) rotate(-3deg)", opacity: "0.4" },
          "100%": { transform: "scale(1) rotate(-1deg)", opacity: "1" }
        }
      },
      animation: {
        ringPulse: "ringPulse 2.2s ease-in-out infinite",
        stampLock: "stampLock 0.22s ease-out forwards"
      }
    }
  },
  plugins: []
};

export default config;