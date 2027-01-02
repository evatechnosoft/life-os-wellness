import { useEffect, useMemo, useState } from 'react'

import { useBack } from '../lib/back'
import { alternatives, EXERCISES, type Exercise as ExerciseData, find, mediaUrl, search } from '../lib/exercises'
import { t } from '../lib/i18n'
import { useMuscleLook } from '../lib/muscleLook'
import { Chip } from './Chip'
import { Exercise } from './Exercise'

/** Salonda sorulan gercek soru: "hangi aletle?" Liste once ona gore daralir. */
export const EQUIPMENT: Record<string, string[] | null> = {
  Hepsi: null,
  Makine: ['machine'],
  Dambıl: ['dumbbell', 'kettlebells'],
  Kablo: ['cable'],
  Bar: ['barbell', 'e-z curl bar'],
  Vücut: ['body only'],
  Lastik: ['bands'],
}

export const MUSCLE: Record<string, string[] | null> = {
  Hepsi: null,
  Göğüs: ['chest'],
  Sırt: ['lats', 'middle back', 'traps'],
  Bel: ['lower back'],
  Omuz: ['shoulders'],
  Biseps: ['biceps'],
  Triseps: ['triceps'],
  Bilek: ['forearms'],
  Karın: ['abdominals'],
  Kalça: ['glutes', 'abductors', 'adductors', 'hip flexors'],
  'Ön bacak': ['quadriceps'],
  'Arka bacak': ['hamstrings'],
  Baldır: ['calves'],
}

type View = 'bar' | 'grid'
const VIEW_KEY = 'exercises.view'

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'bar'
  } catch {
    return 'bar'
  }
}

function Thumb({ e, className }: { e: ExerciseData; className: string }) {
  const { body } = useMuscleLook()
  return e.media[0] === undefined ? (
    <span className={`bg-glass-inset ${className}`} />
  ) : (
    <img src={mediaUrl(e.media[0], body)} alt="" loading="lazy" decoding="async" className={`bg-bg-deep object-cover ${className}`} />
  )
}

/** Ayni kasi baska aletle calistiran ilk iki hareket. Bos ise hic cizilmez. */
function Swaps({ ex }: { ex: ExerciseData }) {
  const swaps = alternatives(ex.id)
    .filter((a) => a.equipment !== ex.equipment)
    .slice(0, 2)
  if (swaps.length === 0) return null
  return (
    <span className="block truncate text-xs text-ink-faint">
      {t('yerine: {names}', { names: swaps.map((a) => a.name).join(' · ') })}
    </span>
  )
}

/**
 * Hareket kutuphanesi (PLAN-COACH S2). Katalog derlemeye gomulu, gorseller
 * ilk gosterimde inip IndexedDB'de kaliyor - ikinci acilis cevrimdisi calisir.
 * `onOpen`: hareketi burada acmak yerine cagirana birakir.
 * `from`: baska ekrandan secilen hareket; onun sayfasiyla acilir, telefonun geri tusu o ekrana doner.
 */
export function Exercises({ from, onOpen }: { from: string | null; onOpen?: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const [equipment, setEquipment] = useState('Hepsi')
  const [muscle, setMuscle] = useState('Hepsi')
  const [open, setOpen] = useState<string | null>(from)
  const show = onOpen ?? setOpen
  const [view, setView] = useState<View>(readView)
  const pickView = (v: View) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      // Private mode: the choice just isn't remembered.
    }
  }

  const list = useMemo(
    () =>
      search(query)
        .filter((e) => EQUIPMENT[equipment]?.includes(e.equipment) ?? true)
        .filter((e) => MUSCLE[muscle] == null || e.primary.some((m) => MUSCLE[muscle]!.includes(m))),
    [query, equipment, muscle],
  )

  useBack(open !== null && from === null, () => setOpen(null))
  // Uzun listenin altindan acilan hareket basindan gorunsun.
  useEffect(() => { if (open !== null) window.scrollTo(0, 0) }, [open])
  const picked = open === null ? null : find(open)

  if (picked !== null) {
    return <Exercise ex={picked} onPick={setOpen} />
  }

  return (
    <div className="flex flex-col gap-3 pt-3">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('Hareket, kas ya da alet ara')}
        aria-label={t('Hareket ara')}
        className="min-h-11 rounded-pill bg-glass-inset px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-a1"
      />

      {/* Iki filtre de yatay kaydirilan cip seridi: native select masaustu
          acilir menusu aciyordu, telefonda yabanci duruyor. Kenara tasarak
          (-mx-4) seridin devami oldugu gorunsun. */}
      <div aria-label={t('Bölge')} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {Object.keys(MUSCLE).map((m) => (
          <span key={m} className="shrink-0">
            <Chip label={t(m)} selected={muscle === m} onToggle={() => setMuscle(m)} />
          </span>
        ))}
      </div>
      <div aria-label={t('Alet')} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {Object.keys(EQUIPMENT).map((o) => (
          <span key={o} className="shrink-0">
            <Chip label={t(o)} selected={equipment === o} onToggle={() => setEquipment(o)} />
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-ink-faint">
          {t(list.length === EXERCISES.length ? '{n} hareket' : '{n} hareket · {all} içinden', { n: list.length, all: EXERCISES.length })}
        </p>
        <div className="flex gap-1" role="group" aria-label={t('Görünüm')}>
          {(['bar', 'grid'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => pickView(v)}
              className={`min-h-9 rounded-pill px-3 text-xs ${view === v ? 'bg-a1 text-solid' : 'bg-glass text-ink-dim'}`}>
              {t(v === 'bar' ? 'Liste' : 'Kart')}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <p className="glass-card p-4 text-sm text-ink-dim">
          {t('Bu filtrede hareket yok.')}
        </p>
      ) : view === 'grid' ? (
        <ul className="grid grid-cols-2 gap-2">
          {list.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => show(e.id)}
                className="glass-card flex w-full flex-col overflow-hidden text-left active:scale-[0.98]">
                <Thumb e={e} className="aspect-square w-full" />
                <span className="flex flex-col gap-0.5 p-2">
                  <span className="line-clamp-2 text-sm leading-tight text-ink">{e.name}</span>
                  <span className="truncate text-xs text-ink-faint">{e.equipment_tr} · {e.primary_tr[0]}</span>
                  {e.cue !== '' && <span className="line-clamp-2 text-xs text-ink-dim">{e.cue}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => show(e.id)}
                className="glass-card flex w-full items-center gap-3 p-2.5 text-left active:scale-[0.99]"
              >
                <Thumb e={e} className="size-14 shrink-0 rounded-field" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink">{e.name}</span>
                  <span className="block truncate text-xs text-ink-faint">
                    {e.equipment_tr} · {e.primary_tr.join(' · ')}
                  </span>
                  {/* Salonda sorulan soru karta girmeden cevaplansin: makine doluysa
                      ayni kasi baska aletle calistiran iki hareket burada yaziyor. */}
                  <Swaps ex={e} />
                </span>
                <svg viewBox="0 0 24 24" aria-hidden className="size-4 shrink-0 text-ink-faint" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
