import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink:   '#F5F2EA', // soft warm cream — primary background
        panel: '#FFFFFF', // pure white — card surface (pops on the cream bg)
        line:  '#D9D3C5', // warm tan border
        glow:  '#1F1F1E', // deep ink for emphasis
        paper: '#1F1F1E', // primary text & primary-button background
        muted: '#6E6960'  // secondary text
      }
    }
  },
  plugins: []
};
export default config;
