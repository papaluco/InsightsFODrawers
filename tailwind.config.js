/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  // Production setting (class strategy). Needed by the production dashboard files.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          // Prototype value kept so existing prototype pages don't shift. Production defines
          // DEFAULT as hsl(var(--primary)) (248 90% 66%), a slightly different purple.
          DEFAULT: '#665AD8',
          light: '#857be0',
          dark: '#4e44c2',
          foreground: 'hsl(var(--primary-foreground))', // production
        },
        // Production
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        customGray: 'rgb(111 113 119)',
        // Prototype
        insightsFavorable: 'hsl(var(--insights-favorable))',
        insightsUnfavorable: 'hsl(var(--insights-unfavorable))',
        insightsNeutral: 'hsl(var(--insights-neutral))',
      },
    },
  },
  plugins: [],
};
