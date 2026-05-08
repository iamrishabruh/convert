import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#070A12',
        panel: '#0E1323',
        line: '#20283F',
        glow: '#7C5CFF'
      }
    }
  },
  plugins: []
};
export default config;
