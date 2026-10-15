/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cuboidal: {
          purple: '#6d1f93',
          orange: '#ee8434',
          blue: '#008dd5',
          white: '#f4faff',
          black: '#0d0d0d',
          border: 'rgba(13, 13, 13, 0.08)',
          muted: '#71717a',
          card: '#ffffff',
          sidebar: '#f7f9fc',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        afacad: ['Afacad', 'Inter', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
        agdasima: ['Agdasima', 'sans-serif'],
        editorial: ['Newsreader', 'Playfair Display', 'Georgia', 'serif'],
      },
      borderRadius: {
        btn: '10px',
        frame: '20px',
      },
    },
  },
  plugins: [],
}
