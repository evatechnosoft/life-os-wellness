import { t } from '../lib/i18n'

const LICENSES = ['by-sa', 'by']

/** Figurun lisansi geregi her surumde bulunur; lisans metinlerine baglanti da sarttir. */
export function Credits() {
  return (
    <p className="px-4 pb-4 pt-2 text-xs text-ink-faint">
      {t('Kas figürü: Écorché (github.com/Charleeh/ecorche), CC BY-SA 4.0. Kaynakları BodyParts3D, © The Database Center for Life Science, CC BY 4.0 ve Z-Anatomy, Gauthier Kervyn, CC BY-SA 4.0. Gruplanıp yeniden işlendi.')} {t('Bu uyarlama da CC BY-SA 4.0 lisanslıdır.')}
      <span className="block">{LICENSES.map((l) => <a key={l} href={`https://creativecommons.org/licenses/${l}/4.0/`} target="_blank" rel="noreferrer" className="mr-3 inline-block py-3 uppercase underline">CC {l} 4.0</a>)}</span>
    </p>
  )
}
