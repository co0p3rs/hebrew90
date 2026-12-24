/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Rubik Variable"', 'Rubik', 'system-ui', 'sans-serif'],
        hebrew: ['"Rubik Variable"', 'Rubik', 'Arial Hebrew', 'sans-serif'],
        cursive: ['"Hebrew90 Cursive"', 'cursive'],
      },
      colors: {
        brand: {
          50: '#effef4',
          100: '#d8fbe5',
          200: '#b3f5cc',
          300: '#79eba7',
          400: '#3dd87b',
          500: '#16bd5b',
          600: '#0c9b48',
          700: '#0d7a3c',
          800: '#106033',
          900: '#0f4f2c',
          950: '#022c15',
        },
        ink: {
          50: '#f6f8f7',
          100: '#e9eeec',
          200: '#d3dcd8',
          300: '#aebdb6',
          400: '#82978e',
          500: '#627a70',
          600: '#4c6158',
          700: '#3e4f48',
          800: '#26322d',
          850: '#1b2520',
          900: '#141c18',
          950: '#0b1410',
        },
      },
      borderRadius: { '2xl': '1rem', '3xl': '1.5rem' },
      boxShadow: {
        card: '0 1px 2px rgba(16, 24, 20, 0.04), 0 4px 16px rgba(16, 24, 20, 0.06)',
        pop: '0 4px 0 0 rgba(12, 155, 72, 1)',
      },
      keyframes: {
        'pop-in': {
          '0%': { transform: 'scale(.92)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        'slide-up': {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        shake: {
          '0%,100%': { transform: 'translateX(0)' },
          '20%,60%': { transform: 'translateX(-6px)' },
          '40%,80%': { transform: 'translateX(6px)' },
        },
        confetti: {
          '0%': { transform: 'translateY(-10vh) rotate(0deg)', opacity: '1' },
          '100%': { transform: 'translateY(105vh) rotate(720deg)', opacity: '0.6' },
        },
      },
      animation: {
        'pop-in': 'pop-in .25s ease-out both',
        'slide-up': 'slide-up .3s ease-out both',
        shake: 'shake .4s ease-in-out',
        confetti: 'confetti 2.6s ease-in forwards',
      },
    },
  },
  plugins: [],
};
