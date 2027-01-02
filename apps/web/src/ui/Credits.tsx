import { t } from '../lib/i18n'

/** Figurun lisansi geregi her surumde gorunur. */
export function Credits() {
  return (
    <p className="px-4 pb-4 pt-2 text-xs text-ink-faint">
      {t('Kas figürü: Écorché (github.com/Charleeh/ecorche), CC BY-SA 4.0. Kaynakları BodyParts3D, © The Database Center for Life Science, CC BY 4.0 ve Z-Anatomy, Gauthier Kervyn, CC BY-SA 4.0. Gruplanıp yeniden işlendi.')}
    </p>
  )
}
