/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // one accent (the navy of the SLATE mark), cool neutrals, one radius scale (rounded-md)
      colors: { ink: "#16202b", muted: "#5a6675", faint: "#8792a0", line: "#dde3ea", paper: "#f4f6f8", accent: "#173f6b", wash: "#e9eff5" },
      fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"], mono: ["var(--font-mono)", "ui-monospace", "monospace"] },
      fontSize: { "2xs": ["0.6875rem", "1rem"] },
    },
  },
  plugins: [],
};
