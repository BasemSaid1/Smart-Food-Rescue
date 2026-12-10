/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // لون أساسي واحد فقط: أخضر غامق هادي
        brand: {
          50: "#E8F4EF",
          100: "#D7ECE3",
          200: "#C9E5D9",
          300: "#A9D6C6",
          400: "#4EA98B",
          500: "#158A66",
          600: "#0F7355",
          700: "#0A5741",
          800: "#0B4433",
          900: "#0B3B2E",
        },
        // محايدات أساس التصميم
        ink: {
          50: "#FAFAFB",
          100: "#F6F7F8",
          200: "#E6E8EB",
          300: "#DDE0E4",
          400: "#8C939B",
          500: "#6E767F",
          600: "#565E67",
          700: "#3A4048",
          800: "#262B31",
          900: "#111318",
        },
        // نفس المحايدات مربوطة على slate عشان الشاشات القديمة تاخد الهوية الجديدة
        slate: {
          50: "#FAFAFB",
          100: "#F6F7F8",
          200: "#E6E8EB",
          300: "#DDE0E4",
          400: "#8C939B",
          500: "#6E767F",
          600: "#565E67",
          700: "#3A4048",
          800: "#262B31",
          900: "#111318",
        },
        danger: {
          50: "#FBEDEB",
          100: "#F6DAD6",
          500: "#C05046",
          600: "#A33A31",
          700: "#8A2F27",
        },
        warn: {
          50: "#FBF3E4",
          100: "#F3E4C6",
          600: "#8A5A12",
          700: "#6F4810",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "IBM Plex Sans Arabic",
          "Segoe UI",
          "Tahoma",
          "system-ui",
          "sans-serif",
        ],
      },
      borderRadius: {
        md: "6px",
        lg: "9px",
        xl: "12px",
        "2xl": "16px",
      },
      boxShadow: {
        sm: "0 1px 2px rgba(17, 19, 24, 0.04)",
        DEFAULT: "0 1px 3px rgba(17, 19, 24, 0.06)",
        md: "0 4px 12px rgba(17, 19, 24, 0.06)",
      },
    },
  },
  plugins: [],
};
