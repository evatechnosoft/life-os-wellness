import { useLiveQuery } from 'dexie-react-hooks'

import { lastDates, shortDate, toLocalDate } from '../lib/date'
import { db } from '../lib/db'
import { setsByMuscle } from '../lib/metrics'
import { RANGE } from '../lib/num'
import { buildWeek, type ProgramState } from '../lib/programBuild'
import { saveDaily } from '../lib/store'
import { Card, NumberField } from './Field'
import { Sparkline } from './Sparkline'

/** Kilo egrisi, son 7 gun ve yapilan antrenmanlar. */
export function Progress({ program, onDay }: { program: ProgramState; onDay: (date: string) => void }) {
  const today = toLocalDate()
  const logs = useLiveQuery(() => db.daily_log.orderBy('date').toArray(), []) ?? []
  const workouts = useLiveQuery(() => db.workout.orderBy('date').reverse().toArray(), []) ?? []
  const weights = logs.filter((l) => l.weight_kg != null)
  const week = workouts.filter((w) => w.date >= lastDates(7)[0]!)
  const lifts = new Set(week.filter((w) => w.type === 'resistance').map((w) => w.date)).size
  const want = buildWeek(program.answers).filter((d) => d.day_type === 'lift').length
  const sets = Object.entries(setsByMuscle(week)).sort((a, b) => b[1] - a[1])
  const most = Math.max(1, ...sets.map(([, n]) => n))

  return (
    <div>
      <Card title="Kilo">
        <NumberField label="Bugün" unit="kg" step={0.1} range={RANGE.weight_kg} value={logs.find((l) => l.date === today)?.weight_kg}
          onCommit={(v) => void saveDaily(today, { weight_kg: v })} />
        {weights.length > 1
          ? <Sparkline label="Kilo" points={weights.slice(-30).map((l) => l.weight_kg ?? null)} />
          : <p className="text-sm text-ink-dim">İkinci tartıdan sonra eğri çıkar.</p>}
      </Card>

      <Card title="Son 7 gün">
        <p className="text-2xl font-semibold tabular-nums">{lifts} / {want} <span className="text-sm font-normal text-ink-dim">antrenman</span></p>
        <ul className="mt-3 flex flex-col gap-2">
          {sets.map(([group, n]) => (
            <li key={group} className="grid grid-cols-[4.5rem_1fr_3.5rem] items-center gap-3 text-sm">
              <span className="text-ink-dim">{group}</span>
              <span className="h-1.5 rounded-full bg-glass-strong"><span className="block h-full rounded-full bg-a1" style={{ width: `${(n / most) * 100}%` }} /></span>
              <span className="text-right tabular-nums">{n} set</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Antrenmanlar">
        {workouts.length === 0 && <p className="text-sm text-ink-dim">İlk setini işaretleyince burada görünür.</p>}
        <ul>
          {workouts.slice(0, 20).map((w) => (
            <li key={w.id}>
              <button type="button" onClick={() => onDay(w.date)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm active:bg-glass">
                <span>{shortDate(w.date)}</span>
                <span className="min-w-0 truncate text-ink-dim">{w.type === 'walk' ? 'yürüyüş' : `${w.sets?.length ?? w.sets_total ?? 0} set · ${w.muscle_groups.join(', ')}`}</span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
