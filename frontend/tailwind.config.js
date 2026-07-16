/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class', // Allow dark mode styling
  theme: {
    extend: {
      colors: {
        darkBg: "#F8FAFC",
        darkCard: "#FFFFFF",
        darkBorder: "#E2E8F0",
        brandBlue: "#3B82F6",
        brandGreen: "#10B981",
        brandRed: "#EF4444",
        brandPurple: "#8B5CF6",
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
