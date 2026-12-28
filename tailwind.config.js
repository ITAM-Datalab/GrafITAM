/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Paleta original (grafo de materias y manual siguen usándola).
        'itam-dark':  '#0D3B2E',
        'itam-core':  '#1E5E4B',
        'itam-muted': '#8CA699',
        'base-cream': '#F4EFEB',
        'base-bone':  '#FCFAF8',
        'alert-rust': '#8C5E58',
        // Estado "Llevando" (mismo valor que COURSE_STATE_STYLES en algorithms/courseStatus.ts).
        'llevando':   '#5762D5',

        // Tokens de DESIGN.md (rediseño: encabezado, bienvenida, Planear Horario).
        'canvas':         '#faf9f5',
        'surface-soft':   '#f5f0e8',
        'surface-card':   '#efe9de',
        'surface-strong': '#e8e0d2',
        'ink':            '#141413',
        'body':           '#3d3d3a',
        'muted':          '#6c6a64',
        'muted-soft':     '#8e8b82',
        'hairline':       '#e6dfd8',
        'primary':          '#cc785c',
        'primary-active':   '#a9583e',
        'primary-disabled': '#e6dfd8',
        'success': '#5db872',
        'warning': '#d4a017',
        'error':   '#c64545',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"EB Garamond"', 'Georgia', '"Times New Roman"', 'serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
}
