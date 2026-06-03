/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        slate: {
          950: '#030712',
          900: '#0f172a',
          800: '#1e293b',
          700: '#334155',
        },
        cyan: {
          400: '#22d3ee',
          500: '#06b6d4',
          600: '#0891b2',
        },
        fuchsia: {
          400: '#e879f9',
          500: '#d946ef',
          600: '#c084fc',
        }
      },
      boxShadow: {
        'cyan-glow': '0 0 20px rgba(6, 182, 212, 0.15)',
        'purple-glow': '0 0 20px rgba(217, 70, 239, 0.15)',
        'cyan-glow-intense': '0 0 25px rgba(6, 182, 212, 0.45)',
        'purple-glow-intense': '0 0 25px rgba(217, 70, 239, 0.45)',
      },
      backgroundImage: {
        'grid-pattern': "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'%3E%3Cpath d='M0 40L40 0H20L0 20M40 40V20L20 40' fill='none' stroke='%23334155' stroke-width='0.5' stroke-opacity='0.1'/%3E%3C/svg%3E\")",
      }
    },
  },
  plugins: [],
}
