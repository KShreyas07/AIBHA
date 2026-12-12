/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Cool light-grey app surfaces (TrafficTrace-style dashboard)
        surface: {
          50: "#FAFBFD",
          100: "#F2F4F8",
          200: "#E8ECF3",
          300: "#DAE0EA",
        },
        // Slate text
        ink: {
          900: "#141824",
          700: "#353C4E",
          500: "#646C80",
          400: "#8D94A6",
          300: "#B9BFCC",
          200: "#DBDFE7",
          100: "#ECEFF4",
        },
        // Electric blue accent (both references)
        brand: {
          50: "#EEF3FF",
          100: "#DCE6FF",
          400: "#638BFA",
          500: "#3F6FEA",
          600: "#2F5BD3",
          700: "#2448A8",
        },
        // Deep navy for the dark sidebar and the landing hero (OneText-style)
        night: {
          950: "#070B1A",
          900: "#0E1426",
          800: "#161D33",
          700: "#222A44",
        },
      },
      fontFamily: {
        display: ["'Plus Jakarta Sans'", "'Inter'", "sans-serif"],
        sans: ["'Inter'", "system-ui", "sans-serif"],
      },
      borderRadius: {
        "4xl": "2rem",
      },
    },
  },
  plugins: [],
};
