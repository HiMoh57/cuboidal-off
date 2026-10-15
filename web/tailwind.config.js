/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          purple: '#6d1f93',
          orange: '#ee8434',
          blue: '#008dd5',
          bg: '#f4faff',
          dark: '#0d0d0d',
          glass: 'rgba(255, 255, 255, 0.75)',
        }
      },
      fontFamily: {
        inter: ['Inter', 'sans-serif'],
        afacad: ['Afacad', 'sans-serif'],
        agdasima: ['Agdasima', 'sans-serif'],
        editorial: ['Newsreader', 'serif'],
      },
      borderRadius: {
        'frame': '20px',
        'btn': '10px',
      }
    },
  },
  plugins: [],
}
