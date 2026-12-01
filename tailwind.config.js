/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./public/**/*.html', './public/js/**/*.js'],
  theme: {
    extend: {
      colors: {
        // Brown theme (matches the Ohm8 logo). Token names kept so the HTML classes stay the same:
        // 'pink' = caramel, 'violet' = coffee brown, 'mango' = logo gold.
        pink: { DEFAULT: '#D4895A', soft: '#F6E3D3', ink: '#8B3A1E' },
        mango: { DEFAULT: '#FFC145', soft: '#FFEEC8', ink: '#8A5A00' },
        pista: { DEFAULT: '#7BC67E', soft: '#E2F4E2', ink: '#2F6B32' },
        violet: { DEFAULT: '#7A4A2E', soft: '#EFE1D4', ink: '#6B3A22' },
        cream: '#FFF8EE',
        latte: '#FCEBD2', // warm tint taken from the Ohm8 logo badge
        choc: { DEFAULT: '#3B2418', soft: '#6B4A3A' },
        whatsapp: '#25D366',
      },
      fontFamily: {
        heading: ['"Baloo 2"', 'ui-rounded', 'system-ui', 'sans-serif'],
        body: ['Poppins', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        pink: '0 12px 28px -10px rgba(170, 100, 60, 0.5)',
        mango: '0 12px 28px -10px rgba(230, 160, 20, 0.55)',
        pista: '0 12px 28px -10px rgba(80, 170, 84, 0.55)',
        violet: '0 12px 28px -10px rgba(90, 50, 30, 0.5)',
        soft: '0 1px 2px rgba(59, 36, 24, 0.06), 0 8px 24px -12px rgba(59, 36, 24, 0.18)',
        lift: '0 2px 4px rgba(59, 36, 24, 0.06), 0 20px 40px -16px rgba(59, 36, 24, 0.3)',
      },
      borderRadius: { blob: '2rem' },
    },
  },
  plugins: [],
};
