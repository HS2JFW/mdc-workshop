/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Kanit', 'Noto Sans Thai', 'Inter', 'sans-serif'],
        num: ['Inter', 'Kanit', 'Noto Sans Thai', 'sans-serif'],
      },
      colors: {
        mdc: {
          primary: '#3f62d3',
          'primary-dark': '#2158bd',
          'primary-hover': '#3251b5',
          accent: '#4575ff',
          'blue-light': '#4776ff',
          'blue-soft': '#4e73de',
          tint: '#eef3ff',
          ice: '#e4eafc',
          canvas: '#f1f4fb',
          navy: '#3a3a5e',
          'navy-deep': '#030650',
          body: '#3a3a3c',
          muted: '#6b7588',
          subtle: '#8f90a6',
          border: '#e4eafc',
          'border-subtle': '#dee2e6',
          amber: '#f59e0b',
          gold: '#fbbf24',
          success: '#41bc63',
          danger: '#ee434c',
        },
      },
      boxShadow: {
        'mdc-card': 'rgba(99, 99, 99, 0.2) 0px 2px 8px 0px',
        'mdc-hover': '0 6px 18px rgba(63, 98, 211, 0.18), rgba(99, 99, 99, 0.12) 0px 2px 6px',
        'mdc-glow': '0px 2px 6px 0px rgba(63, 98, 211, 0.35)',
        'mdc-btn': '0 4px 12px rgba(63, 98, 211, 0.32)',
        'mdc-btn-hover': '0 6px 18px rgba(63, 98, 211, 0.42)',
        'mdc-dialog': '0px 8px 28px rgba(58, 58, 94, 0.16)',
      },
      maxWidth: {
        'mdc': '1392px',
      },
    },
  },
  plugins: [],
}
