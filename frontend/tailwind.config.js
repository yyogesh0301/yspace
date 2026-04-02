/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        discord: {
          bg: '#36393f',
          secondary: '#2f3136',
          tertiary: '#202225',
          input: '#40444b',
          text: '#dcddde',
          muted: '#72767d',
          subtext: '#b9bbbe',
          accent: '#5865f2',
          'accent-hover': '#4752c4',
          green: '#3ba55d',
          danger: '#ed4245',
          mention: '#faa61a',
        },
      },
    },
  },
  plugins: [],
}
