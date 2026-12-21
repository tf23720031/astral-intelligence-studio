/** @type {import('tailwindcss').Config} */
const v = (n) => `rgb(var(--${n}) / <alpha-value>)`
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: v('bg'), surface: v('surface'), raised: v('raised'), ink: v('ink'),
        muted: v('muted'), line: v('line'), lav: v('lav'), gold: v('gold'), silver: v('silver'),
        danger: v('danger'), ok: v('ok'), warn: v('warn'),
        gpt: { DEFAULT: '#8FCDB7', deep: '#1E2622', silver: '#DDE3E1' },
        gemini: { DEFAULT: '#9CC3E4', deep: '#1E3450', silver: '#E2E8EF' },
        claude: { DEFAULT: '#D4A35E', deep: '#6A3D2C', bronze: '#A8764A' },
        berry: { DEFAULT: '#E392AC', cream: '#FBF1EE', lilac: '#C7B2DE' },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', '"Noto Serif TC"', 'serif'],
        serif: ['"Noto Serif TC"', 'serif'],
        sans: ['"Noto Sans TC"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        paper: '0 1px 0 rgb(var(--line) / .6), 0 12px 32px -18px rgb(var(--shadow) / .35)',
        lift: '0 2px 0 rgb(var(--line) / .5), 0 24px 48px -24px rgb(var(--shadow) / .45)',
      },
      letterSpacing: { wider2: '.18em' },
    },
  },
  plugins: [],
}
