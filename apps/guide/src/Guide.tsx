import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useBack } from '../../web/src/lib/back'
import { byMuscle, find } from '../../web/src/lib/exercises'
import { muscleTitle } from '../../web/src/lib/muscleHeat'
import { Credits } from '../../web/src/ui/Credits'
import { Exercise } from '../../web/src/ui/Exercise'
import { Exercises } from '../../web/src/ui/Exercises'
import { FigureBodyPicker } from '../../web/src/ui/FigureBodyPicker'
import { MoveList } from '../../web/src/ui/MoveList'
import { MuscleFigure } from '../../web/src/ui/MuscleFigure'
import { Sheet } from '../../web/src/ui/Sheet'

const FIGURE = 'h-[56svh] max-h-[640px] min-h-[340px]'
const Still = () => <MuscleFigure heat={{}} frame={0} className={`mx-auto mb-11 scale-90 ${FIGURE}`} />
const BodyFigure = lazy(() => import('../../web/src/ui/BodyFigure').catch(() => ({ default: Still })))

/** Acik hareket adreste durur (#Leg_Press): tarayicinin geri tusu calisir, baglanti paylasilir. */
const fromHash = () => find(decodeURIComponent(location.hash.slice(1)))
const open = (id: string): void => { location.hash = id }

/** Kilavuz surumu: kasa dokun ya da listeden sec, hareketi gor. Kayit, program ve hesap yok. */
export function Guide() {
  const [move, setMove] = useState(fromHash)
  const [muscle, setMuscle] = useState<string | null>(null)
  /** Hareketten donunce liste kaldigi yerden devam eder. */
  const listAt = useRef(0)
  const moveId = move?.id ?? null

  useEffect(() => {
    const change = () => { setMuscle(null); setMove(fromHash()) }
    const scroll = () => { if (location.hash.length < 2) listAt.current = window.scrollY }
    window.addEventListener('hashchange', change)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => { window.removeEventListener('hashchange', change); window.removeEventListener('scroll', scroll) }
  }, [])
  useLayoutEffect(() => { window.scrollTo(0, moveId === null ? listAt.current : 0) }, [moveId])
  useBack(move !== null, () => history.back())

  const items = muscle === null ? [] : byMuscle(muscle, { includeSecondary: true })
    .map((ex) => ({ ex, done: 0, want: 0, assist: !ex.primary.includes(muscle) }))
    .sort((a, b) => Number(a.assist) - Number(b.assist))

  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 pt-[calc(1rem+var(--safe-top))] pb-[max(1.5rem,var(--safe-bottom))]">
      {move !== null && (
        <>
          <a href="#" className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-field px-2 text-sm text-ink-dim active:bg-glass"><span aria-hidden className="text-lg">‹</span>Tüm hareketler</a>
          <Exercise ex={move} onPick={open} />
        </>
      )}
      {/* Gizli kalir, kapanmaz: arama ve suzgecler donuste durur. */}
      <div hidden={move !== null}>
        <h1 className="text-2xl font-semibold tracking-tight">Hareket kılavuzu</h1>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink-dim">Bir kasa dokun ya da listeden seç.</p>
          <FigureBodyPicker />
        </div>
        {move === null && (
          <Suspense fallback={<Still />}>
            <BodyFigure heat={{}} picked={muscle} label="Kas figürü. Kasa dokun, hareketleri açılsın" className={FIGURE} onTap={setMuscle} onNear={() => {}} />
          </Suspense>
        )}
        <Exercises from={null} onOpen={open} />
      </div>
      <footer className="pt-6">
        <p className="px-4 text-xs text-ink-dim">Genel bilgidir, hekim önerisinin yerine geçmez.</p>
        <Credits />
        <a href="gizlilik.html" className="inline-flex min-h-11 items-center px-4 text-xs text-ink-dim underline">Gizlilik</a>
      </footer>

      <Sheet open={muscle !== null} onClose={() => setMuscle(null)} title={muscle === null ? '' : muscleTitle(muscle)}>
        <MoveList items={items} onPick={open} />
      </Sheet>
    </div>
  )
}
