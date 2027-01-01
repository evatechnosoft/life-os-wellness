import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the app from /<repo>/; locally it stays at the root.
const base = process.env.PAGES_BASE ?? '/'
// The APK ships its assets on the device, so a service worker only serves a stale UI
// after an update. The native build ships a self-destroying SW that clears the old one.
const native = process.env.WELLNESS_NATIVE === '1'
// Magaza surumu: servis calisani yok (ana uygulamayla ayni adreste denenirken onun onbellegine dokunmaz).
const store = process.env.VITE_EDITION === 'store'

export default defineConfig({
  base,
  plugins: [
    react(),
    // A service worker (and therefore install + offline) needs a secure context.
    // On the LAN that means HTTPS, so the phone gets a self-signed cert to accept once.
    basicSsl(),
    tailwindcss(),
    !store && VitePWA({
      registerType: 'autoUpdate',
      selfDestroying: native,
      includeAssets: ['icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Wellness Tracker',
        short_name: 'Wellness',
        description: 'Gunluk kilo, protein, antrenman ve retro takibi',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // Ayni alan adinda sunucunun kendi sayfalari var; SW bunlari uygulama kabuguna
      // ceviriyordu (/plan/tabak eski uygulama menusunu acti).
      workbox: { globPatterns: ['**/*.{js,css,html,webp,woff2,bin}'], maximumFileSizeToCacheInBytes: 3 * 1024 * 1024, navigateFallbackDenylist: [/^\/(api|plan|ota|bundle)(\/|$)/] },
      devOptions: { enabled: true },
    }),
  ],
  server: {
    host: true,
    port: 5174,
    proxy: { '/api': { target: 'http://127.0.0.1:3011', changeOrigin: true } },
  },
  preview: {
    host: true,
    port: 4173,
    proxy: { '/api': { target: 'http://127.0.0.1:3011', changeOrigin: true } },
  },
})
