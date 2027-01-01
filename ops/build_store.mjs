/**
 * Magaza surumunun web paketi: apps/web/dist-store. Ayri betik: Windows'ta npm betigi icinde ortam degiskeni yazilamiyor.
 * Yollar goreli: ayni paket hem APK icinde hem bir alt klasorde acilir.
 */
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const { status } = spawnSync('npx vite build --outDir dist-store', {
  cwd: fileURLToPath(new URL('../apps/web', import.meta.url)), shell: true, stdio: 'inherit',
  env: { ...process.env, VITE_EDITION: 'store', PAGES_BASE: './' },
})
process.exit(status ?? 1)
