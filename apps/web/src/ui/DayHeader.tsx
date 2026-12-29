import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'

import { lastDates, toLocalDate } from '../lib/date'
import { db } from '../lib/db'
import { dayAverage, movingAverage, weightDelta } from '../lib/metrics'
import { hasTraining, missedMuscles, muscleHeat, muscleNames, muscleTitle, setProgress } from '../lib/muscleHeat'
import { muscleAt } from '../lib/muscleMap'
import { muscleTodo } from '../lib/muscleTodo'
import { useGoals } from '../lib/settings'
import { groupsFor, useSplit, useSplitNotes } from '../lib/split'
import { DAY_TYPE_LABEL, useDayPlan, useWorkoutPlan } from '../lib/workoutPlan'
import { GraffitiTag } from './GraffitiTag'
import { MuscleFigure, MuscleKey, type View } from './MuscleFigure'
import { MusclePopup } from './MusclePopup'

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
      <div className="text-[11px] text-ink-dim">{label}</div>
      <div className="truncate text-[17px] font-semibold leading-tight tabular-nums">{value}</div>
      {hint && <div className={`truncate text-[11px] tabular-nums ${hintTone}`}>{hint}</div>}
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
 * dinlenme gununde son 7 gunu gosterir; kasa dokununca o kasin hareketleri acilir.
 * Yanlarda kilo, protein, uyku, adim.
 * Giris alani yok (alt sayfada).
 */
export function DayHeader({ date, onExercise }: { date: string; onExercise: (id: string) => void }) {
  const [view, setView] = useState<View>('front')
  /** Dokunulan yer; `id` her dokunusta yeni, eski pencerenin gec gelen kapanisi yenisini kapatmasin. */
  const [tap, setTap] = useState<{ id: number; muscle: string | null; x: number; y: number } | null>(null)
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
  const heat = showDay ? muscleHeat(workouts, exercises) : muscleHeat(weekWorkouts, [], goals.sets_per_group)
  const { done, total } = setProgress(workouts, exercises)
  const missed = missedMuscles(weekWorkouts)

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

  return (
    <div className="space-y-3">
      <section className="hero glass-card px-4 pb-3 pt-3">
        <GraffitiTag word={TAG[trained ? 'lift' : (plan?.day_type ?? 'rest')]} />
        <div className="relative flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 truncate text-[15px] font-semibold">
            <span className="text-ink-dim">{date === toLocalDate() ? 'Bugün' : 'Seçili gün'} · </span>
            {title}
          </h2>
          <span className={`shrink-0 text-[13px] tabular-nums ${total > 0 && done >= total ? 'text-a1' : 'text-ink-dim'}`}>{progress}</span>
        </div>

        <div className="relative mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="space-y-5">
            <Stat
              label="7 gün ort."
              value={avg != null ? `${nf1.format(avg)} kg` : '—'}
              hint={delta != null ? `${delta > 0 ? '+' : ''}${nf1.format(delta)} kg/hf` : undefined}
              hintTone={delta != null && delta < 0 ? 'text-work' : 'text-ink-faint'}
            />
            <Stat label="Protein" value={`${protein} g`} hint={`hedef ${goals.protein_g}`} pct={(protein / goals.protein_g) * 100} />
            {veg != null && <Stat label="Sebze" value={`${veg}/5`} />}
          </div>

          <div className="flex flex-col items-center">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Kas figürü, ${view === 'front' ? 'ön' : 'arka'} yüz. Hareket listesini aç`}
              onClick={(e) => {
                const box = e.currentTarget.getBoundingClientRect()
                // Klavyeden acilinca (detail 0) koordinat yok: gunun tamami, figurun ortasinda.
                const keyboard = e.detail === 0
                const x = keyboard ? box.x + box.width / 2 : e.clientX
                const y = keyboard ? box.y + box.height / 2 : e.clientY
                const muscle = keyboard ? null : muscleAt(view, (x - box.x) / box.width, (y - box.y) / box.height)
                setTap({ id: (tap?.id ?? 0) + 1, muscle, x, y })
              }}
            >
              <MuscleFigure heat={heat} view={view} className="h-[320px]" />
            </button>
            <button type="button" onClick={() => setView(view === 'front' ? 'back' : 'front')}
              className="min-h-11 px-3 text-[12px] text-ink-dim">
              {showDay ? '' : 'Son 7 gün · '}
              {view === 'front' ? 'arkayı gör' : 'önü gör'}
            </button>
          </div>

          <div className="space-y-5 text-right">
            {total > 0 && <Stat label="Set" value={`${done}/${total}`} pct={(done / total) * 100} />}
            <Stat label="Uyku" value={sleep != null ? `${Math.floor(sleep / 60)}s ${Math.round(sleep % 60)}d` : '—'} />
            <Stat label="Adım" value={log?.steps != null ? log.steps.toLocaleString('tr-TR') : '—'} />
            {hr != null && <Stat label="Nabız" value={`${Math.round(hr)}`} />}
          </div>
        </div>

        <div className="relative mt-1 space-y-1.5">
          <MuscleKey tone="work" label="Çalışan" names={muscleNames(heat, (k) => k.role === 'work' && k.done > 0)} />
          <MuscleKey tone="wait" label="Çalışacak" names={muscleNames(heat, (k) => k.role === 'work' && k.done === 0)} />
          <MuscleKey tone="assist" label={trained || !showDay ? 'Etkilenen' : 'Etkilenecek'} names={muscleNames(heat, (k) => k.role === 'assist')} />
          {!showDay && hasTraining(weekWorkouts) && missed.length > 0 && (
            <p className="text-[12px] text-ink-dim">Son 7 günde sırası gelen: {missed.join(', ')}</p>
          )}
        </div>
      </section>

      {tap && (
        <MusclePopup
          key={tap.id}
          title={tap.muscle ? muscleTitle(tap.muscle) : 'Bütün hareketler'}
          list={muscleTodo(tap.muscle, date, exercises, weekPlan, workouts)}
          at={tap}
          onPick={onExercise}
          onClose={() => setTap((now) => (now?.id === tap.id ? null : now))}
        />
      )}

      {note && <p className="glass-card px-4 py-2 text-[12px] text-ink-dim">{note}</p>}
    </div>
  )
}
