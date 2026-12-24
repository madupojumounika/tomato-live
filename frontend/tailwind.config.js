export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Fraunces"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace']
      },
      colors: {
        brand: {
          red: '#E54836',
          charcoal: '#171C26',
          ivory: '#F8F7F4',
          cyan: '#17AFC0'
        },
        navy: {
          950: '#0D1119',
          900: '#171C26',
          850: '#1A2130',
          800: '#1F2738',
          700: '#2A344B'
        },
        tomato: {
          500: '#E54836',
          600: '#D63B29'
        }
      },
      boxShadow: {
        'tomato-glow': '0 10px 28px rgba(229, 72, 54, 0.30)',
        'cyan-glow': '0 0 24px rgba(23, 175, 192, 0.28)',
        'card-dark': '0 16px 40px rgba(8, 12, 22, 0.60)',
        editorial: '0 20px 50px rgba(23, 28, 38, 0.08)'
      }
    }
  },
  plugins: []
};
