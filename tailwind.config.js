/** @type {import('tailwindcss').Config} */
export default {
   content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#831B12", // red
          50: "#F0FBFA",
          100: "#CCF5F2",
          200: "#99EAE5",
          300: "#66DED8",
          400: "#33D3CB",
          500: "#0FBAAE",
          600: "#0F9E93",
          700: "#0F8179",
          800: "#831B12",
          900: "#0E5853",
        },
      },
    },
  },
  plugins: [],
}
