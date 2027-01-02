import { t } from '../lib/i18n'
import { type FigureBody, saveLook, useMuscleLook } from '../lib/muscleLook'

const BODIES: [FigureBody, string][] = [['woman', 'Kadın'], ['man', 'Erkek']]

/** Kas figurunun bedeni: kadin ya da erkek. */
export function FigureBodyPicker() {
  const look = useMuscleLook()
  return (
    <div role="group" aria-label={t('Figür')} className="flex shrink-0 rounded-pill bg-glass p-0.5">
      {BODIES.map(([body, label]) => (
        <button key={body} type="button" aria-pressed={look.body === body} onClick={() => saveLook({ ...look, body })}
          className={`min-h-11 rounded-pill px-4 text-sm ${look.body === body ? 'bg-a1 text-solid' : 'text-ink-dim'}`}>
          {t(label)}
        </button>
      ))}
    </div>
  )
}
