import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useRef, useState } from 'react'

import type { Outline } from '../lib/bodyCard'
import { lastDates } from '../lib/date'
import { db } from '../lib/db'
import { STORE } from '../lib/edition'
import { dayAverage, movingAverage, weightDelta } from '../lib/metrics'
import { hasTraining, type Heat, muscleHeat, muscleTitle, setProgress, weekHeat } from '../lib/muscleHeat'
import { muscleTodo } from '../lib/muscleTodo'
import { useGoals } from '../lib/settings'
import { groupsFor, useSplit, useSplitNotes } from '../lib/split'
import { DAY_TYPE_LABEL, useDayPlan, useWorkoutPlan } from '../lib/workoutPlan'
import { GraffitiTag } from './GraffitiTag'
import { MoveList } from './MoveList'
import { MuscleCorners } from './MuscleCorners'
import { MuscleFigure } from './MuscleFigure'
import { MusclePopup } from './MusclePopup'
import { Sheet } from './Sheet'

/** Ilk ekrani doldurur. */
const FIGURE = 'h-[74svh] max-h-[860px] min-h-[420px]'
// 3D kitapligi acilisi bekletmesin; gelene kadar (ve gelmezse) ayni yerde duz goruntu durur.
const BodyFigure = lazy(() => import('./BodyFigure').catch(() => ({ default: Still })))
const Still = ({ heat }: { heat: Heat }) => <MuscleFigure heat={heat} frame={0} className={`mx-auto mb-11 scale-90 ${FIGURE}`} />

/** Grafiti temasinda figurun arkasindaki yazi: gunun isi. */
const TAG = { lift: 'GÜÇ', swim: 'YÜZ', rest: 'YÜRÜ' } as const

const nf1 = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

function Stat({ label, value, hint, hintTone = 'text-ink-faint', pct }: {
  label: string
  value: string
  hint?: string
  hintTone?: string
  /** Hedefe oran; verilirse altina ince cubuk cizilir. */
  pct?: number
}) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-ink-dim">{label}</div>
      <div className="truncate text-lg font-semibold leading-tight tabular-nums">{value}</div>
      {hint && <div className={`truncate text-xs tabular-nums ${hintTone}`}>{hint}</div>}
      {pct != null && (
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-glass-strong">
          <div className="h-full rounded-full bg-a1" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      )}
    </div>
  )
}

/**
 * Gunun ust serildi: yalniz okunur "glance". Ortada kas figuru - set girildikce yanar,
 * dinlenme gununde son 7 gunu gosterir. Parmakla doner; kasa dokununca o kasin hareketleri acilir.
 * Alt koselerinde kas listeleri; altinda kilo, protein, uyku, adim.
 * Giris alani yok (alt sayfada).
 */
export function DayHeader({ date, onExercise }: { date: string; onExercise: (id: string) => void }) {
  /** Dokunulan kas (null = hepsi) ve listenin duracagi kose: dokunulan yerin tersi. */
  const [tap, setTap] = useState<{ muscle: string | null; side: 'left' | 'right' } | null>(null)
  const show = (muscle: string | null, x: number): void =>
    // Liste acikken bosluga dokunmak kapatir.
    setTap((now) => (muscle === null && now !== null ? null : { muscle, side: x < window.innerWidth / 2 ? 'right' : 'left' }))
  /** Figur yakinken yaninda karta yer yok: acik kart kapanir, dokunulan kasin listesi alttan gelir. */
  const [near, setNear] = useState(false)
  /** Acik liste figurun dis hattini buradan alir; her karede yeniden cizim gerekmez. */
  const follow = useRef<(outline: Outline) => void>(() => {})
  const goals = useGoals()
  const split = useSplit()
  const splitNotes = useSplitNotes()
  const plan = useDayPlan(date)
  const weekPlan = useWorkoutPlan()
  const log = useLiveQuery(() => db.daily_log.get(date), [date])
  const week = lastDates(7, new Date(`${date}T12:00:00`))
  const weekWorkouts =
    useLiveQuery(() => db.workout.where('date').between(week[0]!, week[6]!, true, true).toArray(), [date]) ?? []
  const weekLogs =
    useLiveQuery(() => db.daily_log.where('date').between(week[0]!, week[6]!, true, true).toArray(), [date]) ?? []
  const wearable = useLiveQuery(() => db.wearable.where('date').equals(date).toArray(), [date]) ?? []

  const workouts = weekWorkouts.filter((w) => w.date === date)
  const exercises = plan?.day_type === 'lift' ? (plan.exercises ?? []) : []
  const trained = hasTraining(workouts)
  const showDay = trained || exercises.length > 0
  const heat = showDay ? muscleHeat(workouts, exercises) : weekHeat(weekWorkouts, goals.sets_per_group)
  const { done, total } = setProgress(workouts, exercises)

  const protein = log?.protein_g ?? 0
  const planned = groupsFor(split, date)
  const [y, m, d] = date.split('-').map(Number)
  const note = splitNotes[new Date(y!, m! - 1, d!).getDay()]
  const avg = movingAverage(weekLogs.map((l) => l.weight_kg))
  const delta = weightDelta(weekLogs)
  const sleep = dayAverage(wearable, 'sleep_min')
  const hr = dayAverage(wearable, 'resting_hr')
  const veg = log?.veg_servings

  const doneSets = workouts.reduce((sum, w) => sum + (w.sets?.length ?? 0), 0)
  // Plan yuruyus derken salona gidildiyse yapilan is yazilir, plan degil.
  const title =
    trained && exercises.length === 0
      ? 'Salon'
      : (plan?.label ?? (planned.length > 0 ? planned.join(', ') : plan ? DAY_TYPE_LABEL[plan.day_type] : 'Dinlenme'))
  const progress =
    total === 0 ? (doneSets > 0 ? `${doneSets} set yapıldı` : '') : done === 0 ? `${total} set` : done < total ? `${total - done} set kaldı` : 'tamamlandı'

  const list = tap && muscleTodo(tap.muscle, date, exercises, weekPlan, workouts)
  const listTitle = tap?.muscle ? muscleTitle(tap.muscle) : 'Hepsi'

  return (
    <div className="space-y-3">
      <section className="hero glass-card px-4 pb-3 pt-3">
        {/* Ekranin en baskin yazisi gunun isi; gun adi zaten ustteki tarihte. */}
        <div className="relative flex items-baseline justify-between gap-3">
          <h2 className="day-job line-clamp-2 min-w-0 text-2xl font-semibold">{title}</h2>
          <span className={`shrink-0 text-sm tabular-nums ${total > 0 && done >= total ? 'text-a1' : 'text-ink-dim'}`}>{progress}</span>
        </div>

        {/* Figur ekrani doldurur; sayilar asagi inince gelir. */}
        <div className="relative -mx-4 mt-2">
          <GraffitiTag word={TAG[trained ? 'lift' : (plan?.day_type ?? 'rest')]} />
          <Suspense fallback={<Still heat={heat} />}>
            <BodyFigure
              heat={heat}
              picked={tap?.muscle ?? null}
              label="Kas figürü. Hareket listesini aç"
              note={showDay ? undefined : 'Son 7 gün'}
              className={FIGURE}
              onTap={show}
              onOutline={tap && !near ? (o) => follow.current(o) : undefined}
              onNear={(now) => { setNear(now); setTap(null) }}
            />
          </Suspense>
          <MuscleCorners
            heat={heat}
            left={[{ tone: 'work', label: 'Çalışan' }, { tone: 'due', label: showDay ? 'Çalışacak' : 'Sırası gelen' }]}
            right={[{ tone: 'assist', label: trained || !showDay ? 'Etkilenen' : 'Etkilenecek' }]}
            className={FIGURE}
            onPick={show}
          />
          {list && !near && (
            <div className={`pointer-events-none absolute inset-x-3 top-0 z-10 ${FIGURE}`}>
              <MusclePopup
                title={listTitle}
                list={list}
                side={tap.side}
                follow={follow}
                onPick={onExercise}
                onClose={() => setTap(null)}
              />
            </div>
          )}
          <Sheet open={list !== null && near} onClose={() => setTap(null)} title={`${listTitle} · ${list?.when ?? ''}`}>
            {list && <MoveList items={list.items} onPick={onExercise} />}
          </Sheet>
        </div>

        <div className="relative mt-4 grid grid-cols-3 gap-x-4 gap-y-3">
          <Stat
            label="7 gün ort."
            value={avg != null ? `${nf1.format(avg)} kg` : '—'}
            hint={delta != null ? `${delta > 0 ? '+' : ''}${nf1.format(delta)} kg/hf` : undefined}
            hintTone={delta != null && delta < 0 ? 'text-work' : 'text-ink-faint'}
          />
          {!STORE && <Stat label="Protein" value={`${protein} g`} hint={`hedef ${goals.protein_g}`} pct={(protein / goals.protein_g) * 100} />}
          {total > 0 && <Stat label="Set" value={`${done}/${total}`} pct={(done / total) * 100} />}
          {!STORE && <Stat label="Uyku" value={sleep != null ? `${Math.floor(sleep / 60)}s ${Math.round(sleep % 60)}d` : '—'} />}
          {!STORE && <Stat label="Adım" value={log?.steps != null ? log.steps.toLocaleString('tr-TR') : '—'} />}
          {hr != null && <Stat label="Nabız" value={`${Math.round(hr)}`} />}
          {veg != null && <Stat label="Sebze" value={`${veg}/5`} />}
        </div>
      </section>

      {note && <p className="glass-card px-4 py-2 text-xs text-ink-dim">{note}</p>}
    </div>
  )
}
