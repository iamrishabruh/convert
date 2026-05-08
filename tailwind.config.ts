import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#282828',
        panel: '#30302F',
        line: '#464540',
        glow: '#F0EEE8',
        paper: '#F0EEE8',
        muted: '#B8B4AA'
      }
    }
  },
  plugins: []
};
export default config;
