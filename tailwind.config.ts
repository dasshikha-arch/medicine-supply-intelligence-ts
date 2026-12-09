import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        clinical: {
          bg: "#f1f5f9",
          surface: "#ffffff",
          subtle: "#f8fafc",
          ink: "#0f172a",
          muted: "#475569",
          primary: "#0f766e",
          primaryHover: "#115e59",
          focus: "#0284c7",
        },
      },
    },
  },
  plugins: [],
};

export default config;
