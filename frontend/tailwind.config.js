/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,jsx}'],
    theme: {
        extend: {
            colors: {
                surface: '#101114',
                card: '#191b1f',
                border: '#34373e',
                primary: '#ff914f',
                secondary: '#86befc',
                accent: '#ffb789',
                muted: '#a8afbb',
                success: '#4ade80',
                danger: '#ff8585',
                warning: '#fbbf24',
            },
            fontFamily: {
                sans: ['Inter', 'system-ui', 'sans-serif'],
            },
        },
    },
    plugins: [],
}
