/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0c1018",
        panel: "#121824",
        line: "#232c3a",
        muted: "#8995a8",
        accent: "#79f2c0",
        violet: "#a99bff",
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"] },
      boxShadow: { glow: "0 0 42px rgba(121,242,192,.12)" },
    },
  },
  plugins: [],
};
