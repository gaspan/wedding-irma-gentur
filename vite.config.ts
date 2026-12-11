import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Untuk domain custom (walimahirmagentur.web.id) / user-site, pakai '/'.
export default defineConfig({
  base: '/',
  plugins: [react(), tailwindcss()],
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
