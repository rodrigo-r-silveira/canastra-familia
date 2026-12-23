import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          green: "#014A24",
          "green-deep": "#013519",
          "green-felt": "#025D2E",
          red: "#FF0513",
          "red-dark": "#CC0410",
          black: "#000000",
          dark: "#0F1713",
          surface: "#15221B",
          "surface-elevated": "#1C2E24",
          white: "#FFFFFF",
          light: "#F9FAFB",
          action: "#10B981",
          gold: "#F59E0B",
        },
      },
      fontFamily: {
        sans: ["var(--font-poppins)", "Poppins", "system-ui", "sans-serif"],
      },
      boxShadow: {
        felt: "0 14px 36px -12px rgba(0, 0, 0, 0.65)",
        card: "0 10px 25px -8px rgba(0, 0, 0, 0.55)",
      },
    },
  },
  plugins: [],
};

export default config;

