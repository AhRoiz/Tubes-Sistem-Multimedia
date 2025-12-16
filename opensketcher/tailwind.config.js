/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        dark: {
          bg: '#121212',        // Latar belakang utama
          panel: '#1E1E2F',     // Latar belakang panel/toolbar
          hover: '#2A2A3C',     // Warna hover item
          border: '#2A2A3C',    // Warna border
          text: '#E0E0E0',      // Warna teks utama
          muted: '#A0A0A0'      // Warna teks non-aktif
        },
        brand: {
          primary: '#FF6B6B',   // Warna aksen (merah/coral)
        }
      },
      fontFamily: {
        hand: ['Patrick Hand', 'cursive'],
      }
    },
  },
  plugins: [],
}