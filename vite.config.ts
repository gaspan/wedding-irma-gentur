import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "media-src 'self'",
  "frame-src https://www.google.com https://maps.google.com",
  "connect-src 'self' https://script.google.com https://script.googleusercontent.com https://api.ipify.org https://ipapi.co https://cloudflareinsights.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

function cspPlugin(): Plugin {
  return {
    name: 'inject-production-csp',
    apply: 'build',
    transformIndexHtml(html) {
      const meta = `    <meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />\n`
      return html.replace('    <meta name="referrer"', `${meta}    <meta name="referrer"`)
    },
  }
}

// Untuk domain custom (walimahirmagentur.web.id) / user-site, pakai '/'.
export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss(), cspPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('framer-motion') || id.includes('motion-dom')) return 'motion'
          if (id.includes('@supabase')) return 'supabase'
        },
      },
    },
  },
})
