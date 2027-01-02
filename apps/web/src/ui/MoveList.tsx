import { t } from '../lib/i18n'
import { shortName } from '../lib/shortNames'
import type { Todo } from '../lib/muscleTodo'

/** Dokununca hareketin sayfasini acan satirlar: kisa ad, altinda ince yaziyla farki ve set. Yardimci hareket soluk, biten yesil. */
export function MoveList({ items, onPick }: { items: Todo[]; onPick: (exerciseId: string) => void }) {
  return (
    <>
      {items.length === 0 && <p className="px-2 py-2 text-sm text-ink-dim">{t('Kütüphanede bu bölgeye özel hareket yok.')}</p>}
      <ul>
        {items.map(({ ex, done, want, assist }) => {
          const [name, detail] = shortName(ex)
          const sets = done >= want ? `✓ ${done} set` : done > 0 ? `${done}/${want} set` : `${want} set`
          return (
            <li key={ex.id}>
              <button type="button" onClick={() => onPick(ex.id)}
                className="block min-h-11 w-full rounded-field px-2 py-1 text-left active:bg-glass-strong">
                <span className={`block text-sm leading-tight ${assist ? 'text-ink-dim' : ''}`}>{name}{assist && <span className="sr-only"> ({t('yardımcı')})</span>}</span>
                <span className={`block text-xs font-light leading-tight tabular-nums ${want > 0 && done >= want ? 'text-work' : 'text-ink-dim'}`}>
                  {detail}{want > 0 && ` · ${sets}`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
