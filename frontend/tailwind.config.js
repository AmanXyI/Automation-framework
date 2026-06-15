/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy:    "#0d1117",
        surface: "#161b22",
        "surface-high": "#1c2128",
        border:  "#30363d",
        accent:  "#4f8ef7",
        success: "#3fb950",
        danger:  "#f85149",
        warning: "#d29922",
        muted:   "#8b949e",
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.3)",
        modal: "0 20px 60px rgba(0,0,0,0.7)",
        glow: "0 0 0 3px rgba(79,142,247,0.25)",
      },
    },
  },
  plugins: [],
};
