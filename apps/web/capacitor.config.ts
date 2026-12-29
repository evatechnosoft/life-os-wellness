import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.evaitec.wellness',
  appName: 'Wellness',
  webDir: 'dist',
  android: {
    // Debug builds only; the app is sideloaded, never published to Play.
    allowMixedContent: true,
  },
  plugins: {
    // Ekranlar hep koyu: telefon acik temadayken de cubuk yazilari acik renk kalsin.
    SystemBars: { style: 'DARK' },
  },
}

export default config
