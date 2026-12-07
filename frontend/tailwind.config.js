/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#040B1A',
          900: '#07142B',
          800: '#0D234A',
          700: '#14356B',
        },
        shield: {
          teal: '#06B6D4',
          emerald: '#10B981',
          orange: '#0EA5E9',
          orangeHover: '#0284C7',
        },
        surface: {
          page: 'var(--vs-surface-page)',
          card: 'var(--vs-surface-card)',
          muted: 'var(--vs-surface-muted)',
          border: 'var(--vs-border-subtle)',
        },
      },
      fontFamily: {
        display: ['Space Grotesk', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 4px 24px -4px rgba(2, 6, 23, 0.55), inset 0 1px 0 0 rgba(148, 163, 184, 0.08)',
        modal: '0 24px 54px -12px rgba(2, 6, 23, 0.78), inset 0 1px 0 0 rgba(148, 163, 184, 0.12)',
      },
    },
  },
  plugins: [],
};
