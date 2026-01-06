/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'sentinel-dark': '#0f172a',
        'sentinel-card': '#1e293b',
        'sentinel-accent': '#3b82f6',
        'sentinel-danger': '#ef4444',
      }
    },
  },
  plugins: [],
}
