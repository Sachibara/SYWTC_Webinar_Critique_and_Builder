/** SYWTC design tokens — source: Brand Guide SYWTC 2023.pdf */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        gold: { DEFAULT: '#FFCD02', 50: '#FFFBE6', 100: '#FFF3B3', 200: '#FFE466', 300: '#FFD933', 400: '#FFCD02', 500: '#E6B800', 600: '#B38F00', 700: '#806600' },
        ink: { DEFAULT: '#000000', 900: '#0A0A0A', 800: '#141414', 700: '#1F1F1F', 600: '#333333', 500: '#555555', 400: '#7A7A7A', 300: '#A3A3A3', 200: '#D4D4D4', 100: '#EDEDED', 50: '#F7F7F7' },
      },
      fontFamily: {
        display: ['"Big Shoulders Display"', 'Impact', 'sans-serif'],
        sans: ['Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        alt: ['Barlow', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      letterSpacing: { brand: '0.18em' },
      borderRadius: { brand: '0.5rem' },
      boxShadow: { brand: '0 1px 0 0 #000, 0 0 0 1px #000' },
    },
  },
  plugins: [],
};
