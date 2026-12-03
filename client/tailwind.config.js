/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        nt: {
          bg: 'var(--nt-bg)',
          secondary: 'var(--nt-secondary)',
          card: 'var(--nt-card)',
          elevated: 'var(--nt-elevated)',
          border: 'var(--nt-border)',
          accent: '#37C989',
          accentHover: '#2BB579',
          mint: '#91E5BA',
          text: 'var(--nt-text)',
          muted: 'var(--nt-muted)',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        card: '0 8px 30px rgba(0, 0, 0, 0.28)',
        glow: '0 0 28px rgba(55, 201, 137, 0.16)',
      },
    },
  },
  plugins: [],
};
