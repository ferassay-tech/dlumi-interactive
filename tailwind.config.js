/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        lumi: {
          bg: '#EAF5FA',
          soft: '#CDEBFA',
          mist: '#DCEEF8',
          navy: '#142D42',
          navySoft: '#2E4C66',
          accent: '#5BA9E8',
          accentDeep: '#2C7DC4',
          blush: '#F3B4C4',
          pearl: '#FFFFFF',
        },
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 20px 60px -15px rgba(20, 45, 66, 0.10), 0 4px 16px -4px rgba(91, 169, 232, 0.14)',
        pill: '0 10px 30px -8px rgba(20, 45, 66, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
        glow: '0 0 40px rgba(91, 169, 232, 0.28)',
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '2.5rem',
      },
      animation: {
        floatSlow: 'floatSlow 7s ease-in-out infinite',
        floatMed: 'floatMed 5.5s ease-in-out infinite',
        pulseSoft: 'pulseSoft 3.2s ease-in-out infinite',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-14px) rotate(2deg)' },
        },
        floatMed: {
          '0%, 100%': { transform: 'translateY(0px) scale(1)' },
          '50%': { transform: 'translateY(-9px) scale(1.03)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.75', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.08)' },
        },
      },
    },
  },
  plugins: [],
};
