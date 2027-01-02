import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.evaitec.moveguide',
  appName: 'Evaitec Fit',
  webDir: 'dist',
  // YouTube gomulu oynaticida adresin uygulama kimligi olmasini ister (Referer: https://com.evaitec.moveguide).
  server: { hostname: 'com.evaitec.moveguide' },
  plugins: {
    // Ekranlar hep koyu: telefon acik temadayken de cubuk yazilari acik renk kalsin.
    SystemBars: { style: 'DARK' },
  },
}

export default config
