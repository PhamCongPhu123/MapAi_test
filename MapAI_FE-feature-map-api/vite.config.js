import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), VitePWA({
    injectRegister: null,
    manifest: {
      name: 'MapAI Đà Nẵng',
      short_name: 'MapAI',
      lang: 'vi',
      display: 'standalone',
      start_url: '/',
      theme_color: '#101e36',
      background_color: '#0f172a',
      icons: [
        { src: '/mapai-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
        { src: '/mapai-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
      ],
    },
    workbox: {
      clientsClaim: true,
      cleanupOutdatedCaches: true,
      globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      navigateFallbackAllowlist: [/^\/(?:(?:offline-toolkit|trip-planner|visual-translator|travel-passport)\/?)?(?:\?.*)?$/i],
    },
  })],
})
