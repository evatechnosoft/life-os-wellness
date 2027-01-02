import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.evaitec.moveguide',
  appName: 'Eva Hareket Kılavuzu',
  webDir: 'dist',
  plugins: {
    // Ekranlar hep koyu: telefon acik temadayken de cubuk yazilari acik renk kalsin.
    SystemBars: { style: 'DARK' },
  },
}

export default config
