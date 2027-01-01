/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Future Learning Universe — primary brand ramp (brand-600 === #2563EB)
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
          950: '#172554',
        },
        // Semantic surfaces used by the light theme
        surface: {
          DEFAULT: '#ffffff',
          subtle: '#f8fafc',
          muted: '#f5f7fb',
          brand: '#eef2ff',
          violet: '#f5f3ff',
          cyan: '#ecfeff',
          pink: '#fdf2f8',
        },
        ink: {
          900: '#111827',
          800: '#1e293b',
          600: '#475569',
          500: '#64748b',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
      },
      borderRadius: {
        soft: '10px',
        card: '14px',
        panel: '18px',
        surface: '24px',
        hero: '32px',
      },
      boxShadow: {
        soft: '0 8px 24px rgba(15,23,42,.06)',
        lift: '0 18px 45px rgba(15,23,42,.08)',
        depth: '0 30px 80px rgba(15,23,42,.12)',
        'glow-blue': '0 0 40px rgba(37,99,235,.18)',
        'glow-violet': '0 0 40px rgba(124,58,237,.15)',
        'glow-cyan': '0 0 40px rgba(6,182,212,.16)',
        // Legacy aliases kept so existing markup keeps working, restyled to the new system
        card: '0 8px 24px rgba(15,23,42,.06)',
        'card-hover': '0 18px 45px rgba(15,23,42,.08)',
      },
      backgroundImage: {
        'gradient-brand': 'var(--gradient-brand)',
        'gradient-violet-pink': 'var(--gradient-violet-pink)',
        'gradient-blue-cyan': 'var(--gradient-blue-cyan)',
        'gradient-hero': 'var(--gradient-hero)',
        'gradient-aurora': 'var(--gradient-aurora)',
        'gradient-mesh-soft': 'var(--gradient-mesh-soft)',
      },
      transitionTimingFunction: {
        emphasized: 'cubic-bezier(0.16, 1, 0.3, 1)',
        standard: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      keyframes: {
        'float-soft': {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)' },
          '50%': { transform: 'translate3d(0, -8px, 0)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) rotate(0deg)' },
          '50%': { transform: 'translate3d(0, -14px, 0) rotate(2deg)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '70%': { transform: 'scale(1.6)', opacity: '0' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'gradient-pan': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        'draw-line': {
          from: { strokeDashoffset: '1' },
          to: { strokeDashoffset: '0' },
        },
      },
      animation: {
        'float-soft': 'float-soft 6s ease-in-out infinite',
        'float-slow': 'float-slow 9s ease-in-out infinite',
        'pulse-ring': 'pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        shimmer: 'shimmer 1.8s infinite',
        'gradient-pan': 'gradient-pan 8s ease infinite',
      },
    },
  },
  plugins: [],
};
