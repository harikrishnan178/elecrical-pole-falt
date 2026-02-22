/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        accent: "#7c3aed",
        dark: {
          500: "#3f3f46",
          600: "#27272a",
          700: "#18181b",
          800: "#09090b",
          900: "#030303",
        },
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
        "fault-pulse": { "0%,100%": { boxShadow: "0 0 0 0 rgba(239,68,68,0)" }, "50%": { boxShadow: "0 0 0 6px rgba(239,68,68,0.15)" } },
      },
      animation: {
        "fade-in": "fade-in 0.25s ease both",
        "fault-pulse": "fault-pulse 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
