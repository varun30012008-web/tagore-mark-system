/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Luxury Modern Theme with dynamic CSS variable mapping
        background: 'var(--bg-page)',
        surface: 'var(--card-bg)',
        surfaceLight: '#1E293B',
        surfaceHover: 'rgba(30, 41, 59, 0.85)',
        border: 'var(--card-border)',
        borderSubtle: 'rgba(255, 255, 255, 0.06)',
        primary: '#4F46E5',      // Indigo
        primaryHover: '#6366F1',
        primaryLight: '#818CF8',
        accent: '#D97706',       // Warm Amber/Gold
        accentGlow: 'rgba(217, 119, 6, 0.25)',
        textMain: 'var(--text-main)',
        textMuted: 'var(--text-muted)',
        textDim: 'var(--text-dim)',
        
        // Brand & Legacy Mappings
        ink: '#0F172A',
        ink2: '#1E293B',
        gold: '#F59E0B',
        goldSoft: '#FEF3C7',
        parchment: 'var(--bg-page)',
        leaf: '#10B981',         // Emerald
        clay: '#F43F5E',         // Rose / Crimson
        slateline: 'var(--card-border)',
        success: '#10B981',
        danger: '#F43F5E',
        warning: '#F59E0B',
        info: '#38BDF8',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Outfit"', '"Fraunces"', 'sans-serif'],
        body: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        card: '0 4px 20px -2px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.08)',
        glow: '0 0 25px -5px rgba(79, 70, 229, 0.5)',
        glowGold: '0 0 25px -5px rgba(245, 158, 11, 0.4)',
        innerGlass: 'inset 0 1px 1px 0 rgba(255, 255, 255, 0.15)',
      },
      borderRadius: {
        card: '16px',
        xl: '16px',
        '2xl': '24px',
        '3xl': '32px',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-up': 'slideUp 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'float': 'float 4s ease-in-out infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
    },
  },
  plugins: [],
}
