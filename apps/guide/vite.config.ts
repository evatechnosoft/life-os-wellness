import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Yollar goreli: ayni paket hem uygulamada hem bir alt klasorde (/plan/sade/) acilir.
  base: './',
  // Ortak kod (apps/web/src/lib/db.ts) ayni adreste ana uygulamanin veritabanina dokunmasin.
  define: { 'import.meta.env.VITE_EDITION': '"store"' },
  plugins: [react(), tailwindcss()],
})
