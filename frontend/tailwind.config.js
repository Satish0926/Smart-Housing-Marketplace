/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        slateBg: "#eef4fb",
        slateBgDeep: "#e3ecf8",
        panel: "#ffffff",
        panelSoft: "#f7fbff",
        panelMuted: "#ebf3fb",
        accent: "#1769ff",
        accentSoft: "#0d4ec9",
        accentGlow: "#7dc5ff",
        textMain: "#10203a",
        textDim: "#5d6e86",
        textSoft: "#8d9bb0",
        success: "#14946a",
        warning: "#d88a1d",
        danger: "#d9344f"
      },
      boxShadow: {
        premium: "0 24px 70px rgba(10, 26, 59, 0.14)",
        soft: "0 14px 36px rgba(10, 26, 59, 0.08)",
        innerLight: "inset 0 1px 0 rgba(255,255,255,0.85)"
      },
      fontFamily: {
        sans: ["Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Sora", "Manrope", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      keyframes: {
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(18px)" },
          "100%": { opacity: "1", transform: "translateY(0)" }
        },
        pageIn: {
          "0%": { opacity: "0", transform: "translateY(22px) scale(0.985)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" }
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" }
        },
        glowPulse: {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(23, 105, 255, 0.18)" },
          "50%": { boxShadow: "0 0 0 12px rgba(23, 105, 255, 0)" }
        }
      },
      animation: {
        "fade-up": "fadeUp 0.55s ease-out",
        "page-in": "pageIn 0.55s cubic-bezier(0.22, 1, 0.36, 1)",
        shimmer: "shimmer 1.7s linear infinite",
        "glow-pulse": "glowPulse 2.6s ease-in-out infinite"
      }
    }
  },
  plugins: []
};
