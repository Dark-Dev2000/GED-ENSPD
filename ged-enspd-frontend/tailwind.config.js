/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  // Le mode sombre est piloté par la classe `dark` posée sur <html> par le ThemeContext.
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      colors: {
        // Palette institutionnelle : bleu profond #00355F (cahier des charges)
        // décliné en échelle monotone. Aucun dégradé, aucun effet lumineux.
        brand: {
          50: '#EFF5FA',
          100: '#D8E6F2',
          200: '#B4CDE2',
          300: '#89ADD0',
          400: '#5F8CBB',
          500: '#40709F',
          600: '#30597F',
          700: '#27496B',
          800: '#00355F',
          900: '#002C4D',
          950: '#001E36',
        },
        surface: '#F6F7F9',
      },
      boxShadow: {
        // Ombre très discrète, sans effet lumineux.
        carte: '0 1px 2px rgba(16, 24, 40, 0.06), 0 1px 3px rgba(16, 24, 40, 0.04)',
        survol: '0 2px 6px rgba(16, 24, 40, 0.08)',
      },
      maxWidth: {
        contenu: '76rem',
      },
    },
  },
  plugins: [],
}
