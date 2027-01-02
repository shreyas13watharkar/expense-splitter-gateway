/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif']
      },
      colors: {
        brand: {
          indigo: '#4f46e5',
          emerald: '#059669',
          rose: '#e11d48'
        }
      },
      boxShadow: {
        card: '0 12px 32px rgba(15, 23, 42, 0.06)'
      }
    }
  },
  plugins: []
};
