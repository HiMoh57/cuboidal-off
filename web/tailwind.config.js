/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Cursor-inspired Paper & Ink Design Tokens (Docs/design_token.txt)
        parchment: '#f7f7f4',
        bone: '#f2f1ed',
        linen: '#e6e5e0',
        stone: '#cdcdc9',
        mist: '#a1a19f',
        driftwood: '#84847e',
        ash: '#7a7974',
        ink: '#26251e',
        ember: '#f54e00',
        amber: '#c08532',
        forest: '#34785c',
        verdant: '#1f8a65',
        crimson: '#cf2d56',

        // Semantic surface tokens
        surface: {
          canvas: '#f7f7f4',
          card: '#f2f1ed',
          elevated: '#e6e5e0',
          outline: '#cdcdc9',
        },

        // Legacy brand mappings gently mapped to token equivalents
        brand: {
          purple: '#26251e',
          orange: '#f54e00',
          blue: '#34785c',
          bg: '#f7f7f4',
          dark: '#26251e',
          glass: 'rgba(247, 247, 244, 0.85)',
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
      },
      boxShadow: {
        'subtle': 'rgb(235, 234, 229) 0px 0px 0px 2px',
        'subtle-2': '0 0 0 1px #cdcdc9, 0 18px 36px -18px rgba(38, 37, 30, 0.28)',
        'paper': '0 0 0 1px #cdcdc9, 0 14px 32px rgba(38, 37, 30, 0.06)',
      }
    },
  },
  plugins: [],
}
