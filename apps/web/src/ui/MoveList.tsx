import type { Todo } from '../lib/muscleTodo'

/** Dokununca hareketin sayfasini acan satirlar: ad, yapilan set ya da alet. */
export function MoveList({ items, onPick }: { items: Todo[]; onPick: (exerciseId: string) => void }) {
  return (
    <>
      {items.length === 0 && <p className="px-2 py-2 text-sm text-ink-dim">Kütüphanede bu bölgeye özel hareket yok.</p>}
      <ul>
        {items.map(({ ex, done, want, assist }) => {
          const finished = want > 0 && done >= want
          return (
            <li key={ex.id}>
              <button type="button" onClick={() => onPick(ex.id)}
                className="flex min-h-12 w-full items-center gap-3 rounded-field px-2 py-1.5 text-left active:bg-glass-strong">
                {/* Oneride isaretlenecek set yok. */}
                {want > 0 && (
                  <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] ${finished ? 'bg-work text-solid' : 'border border-edge'}`}>
                    {finished && '✓'}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm leading-tight ${finished ? 'text-ink-dim' : ''}`}>{ex.name}</span>
                  <span className="block text-[12px] text-ink-dim tabular-nums">
                    {want > 0 ? (done > 0 ? `${done}/${want} set` : `${want} set`) : ex.equipment_tr}
                    {assist && ' · yardımcı'}
                  </span>
                </span>
                {ex.video && <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 fill-current text-ink-dim"><path d="M7 4.5v15l12.5-7.5z" /></svg>}
              </button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
