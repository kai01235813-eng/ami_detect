/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'kepco-blue': {
          50: '#e6f0ff',
          100: '#b3d1ff',
          200: '#80b3ff',
          300: '#4d94ff',
          400: '#1a75ff',
          500: '#0066ff',
          600: '#0052cc',
          700: '#003d99',
          800: '#002966',
          900: '#001433',
        },
        'kepco-navy': {
          50: '#e8ebf0',
          100: '#b8c2d1',
          200: '#8899b3',
          300: '#587094',
          400: '#284776',
          500: '#1a3a5c',
          600: '#152e4a',
          700: '#102238',
          800: '#0b1726',
          900: '#060b14',
        }
      }
    },
  },
  plugins: [],
}
