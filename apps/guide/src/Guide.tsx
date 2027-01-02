import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'

import { useBack } from '../../web/src/lib/back'
import { byMuscle, type Exercise as Ex, find } from '../../web/src/lib/exercises'
import { toggleFavorite, useFavorites } from '../../web/src/lib/favorites'
import { t } from '../../web/src/lib/i18n'
import { currentLang, LANGS, saveLang } from '../../web/src/lib/langs'
import { muscleTitle } from '../../web/src/lib/muscleHeat'
import type { Todo } from '../../web/src/lib/muscleTodo'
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
/** Kas adi olmayan alt sayfalar: kaydedilenler, dil, lisanslar. */
const SAVED = '*'
const LANG = '@'
const ABOUT = '?'
const TITLES: Record<string, string> = { [SAVED]: 'Kaydettiklerim', [LANG]: 'Dil', [ABOUT]: 'Hakkında ve lisanslar' }
const row = (ex: Ex, assist = false): Todo => ({ ex, done: 0, want: 0, assist })

const Star = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden className={`size-6 ${on ? 'text-a1' : ''}`} fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
    <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
  </svg>
)

const open = (id: string): void => { location.hash = id }

/** Kilavuz surumu: kasa dokun ya da listeden sec, hareketi gor. Kayit, program ve hesap yok. */
export function Guide() {
  const [move, setMove] = useState(fromHash)
  const [sheet, setSheet] = useState<string | null>(null)
  const favorites = useFavorites()
  const lang = currentLang()
  /** Hareketten donunce liste kaldigi yerden devam eder. */
  const listAt = useRef(0)
  const moveId = move?.id ?? null

  useEffect(() => {
    const change = () => { setSheet(null); setMove(fromHash()) }
    const scroll = () => { if (location.hash.length < 2) listAt.current = window.scrollY }
    window.addEventListener('hashchange', change)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => { window.removeEventListener('hashchange', change); window.removeEventListener('scroll', scroll) }
  }, [])
  useLayoutEffect(() => { window.scrollTo(0, moveId === null ? listAt.current : 0) }, [moveId])
  useBack(move !== null, () => history.back())

  const saved = favorites.flatMap((id) => find(id) ?? []).map((ex) => row(ex))
  const muscle = sheet === null || sheet in TITLES ? null : sheet
  const items = muscle === null ? saved : byMuscle(muscle, { includeSecondary: true })
    .map((ex) => row(ex, !ex.primary.includes(muscle)))
    .sort((a, b) => Number(a.assist) - Number(b.assist))

  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 pt-[calc(1rem+var(--safe-top))] pb-[max(1.5rem,var(--safe-bottom))]">
      {move !== null && (
        <>
          <div className="flex items-center justify-between">
            <a href="#" className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-field px-2 text-sm text-ink-dim active:bg-glass"><span aria-hidden className="text-lg">‹</span>{t('Tüm hareketler')}</a>
            <button type="button" aria-label={t('Hareketi kaydet')} aria-pressed={favorites.includes(move.id)} onClick={() => toggleFavorite(move.id)} className="-mr-2 grid size-11 place-items-center rounded-field active:bg-glass"><Star on={favorites.includes(move.id)} /></button>
          </div>
          <Exercise ex={move} onPick={open} />
        </>
      )}
      {/* Gizli kalir, kapanmaz: arama ve suzgecler donuste durur. */}
      <div hidden={move !== null}>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{t('Hareket kılavuzu')}</h1>
          <div className="-mr-2 flex items-center">
            {saved.length > 0 && <button type="button" onClick={() => setSheet(SAVED)} aria-label={t('Kaydettiklerim, {n} hareket', { n: saved.length })} className="inline-flex min-h-11 items-center gap-1.5 rounded-field px-2 text-sm tabular-nums active:bg-glass"><Star on />{saved.length}</button>}
            <button type="button" onClick={() => setSheet(LANG)} aria-label={t('Dil')} className="min-h-11 min-w-11 rounded-field px-2 text-sm uppercase text-ink-dim active:bg-glass">{lang}</button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink-dim">{t('Bir kasa dokun ya da listeden seç.')}</p>
          <FigureBodyPicker />
        </div>
        {move === null && (
          <Suspense fallback={<Still />}>
            <BodyFigure heat={{}} picked={muscle} label={t('Kas figürü. Kasa dokun, hareketleri açılsın')} className={FIGURE} onTap={setSheet} onNear={() => {}} />
          </Suspense>
        )}
        <Exercises from={null} onOpen={open} />
        <footer className="pt-6 text-xs text-ink-dim">
          <p className="px-2">{t('Genel bilgidir, hekim önerisinin yerine geçmez.')}</p>
          <nav className="flex flex-wrap">
            <button type="button" onClick={() => setSheet(ABOUT)} className="min-h-11 px-2 underline">{t('Hakkında ve lisanslar')}</button>
            <a href={t('gizlilik.html')} className="inline-flex min-h-11 items-center px-2 underline">{t('Gizlilik')}</a>
            <a href="mailto:support@evaitec.com?subject=Evaitec%20Fit" className="inline-flex min-h-11 items-center px-2 underline">{t('Görüş bildir')}</a>
          </nav>
        </footer>
      </div>

      <Sheet open={sheet !== null} onClose={() => setSheet(null)} title={muscle !== null ? muscleTitle(muscle) : t(TITLES[sheet ?? SAVED]!)}>
        {sheet === ABOUT ? (
          <>
            <p className="px-4 text-sm text-ink-dim">{t('Genel bilgidir. Bu uygulama tıbbi cihaz değildir; hastalık teşhis etmez, tedavi etmez, iyileştirmez, önlemez. Ağrın ya da bir sağlık sorunun varsa başlamadan önce hekimine danış.')}</p>
            <Credits />
          </>
        ) : sheet === LANG ? (
          <ul>
            {Object.entries(LANGS).map(([code, { label }]) => (
              <li key={code}><button type="button" lang={code} aria-pressed={code === lang} onClick={() => saveLang(code)} className={`min-h-11 w-full rounded-field px-2 text-left text-sm active:bg-glass-strong ${code === lang ? 'text-a1' : ''}`}>{label}</button></li>
            ))}
          </ul>
        ) : <MoveList items={items} onPick={open} />}
      </Sheet>
    </div>
  )
}
