import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'

import { db, type Workout } from '../lib/db'
import { alternatives, find, variants } from '../lib/exercises'
import { numText, parseNum } from '../lib/num'
import { swapRest } from '../lib/planEdit'
import { buildWorkout, bump, fromServer, prefill, swapRows, type LogRow, typeWeight } from '../lib/sessionLog'
import { upsertWorkout } from '../lib/store'
import { saveDayExercises, useDayPlan } from '../lib/workoutPlan'
import { Exercise } from './Exercise'
import { Card, NumInput } from './Field'
import { Sheet } from './Sheet'
import { isPlaying, playExercise } from './videoDock'

type Stored = { workoutId: string; rows: LogRow[] }

const key = (date: string) => `session_log:${date}`

/**
 * Salon gunu set kaydi. Plan "lift" degilse cizilmez. Durum settings'te gun
 * anahtariyla durur: uygulama kapanip acilinca isaretler kaybolmaz.
 */
export function SessionLog({ date, today }: { date: string; today: Workout[] }) {
  const day = useDayPlan(date)
  const [picking, setPicking] = useState<string | null>(null)
  const stored = useLiveQuery(() => db.settings.get(key(date)), [date])
  const history = useLiveQuery(() => db.workout.toArray(), []) ?? []

  if (day?.day_type !== 'lift' || !day.exercises?.length) return null

  // Saatin bugun buldugu direnc seansi varsa setler ona yazilir - ayni antrenman iki satir olmaz.
  const base = today.find((w) => w.type === 'resistance')
  // Taslak, sunucuda onda olmayan set varsa bayattir (sohbetten/baska cihazdan eklenmis):
  // POST tam liste oldugu icin bayat taslakla kaydetmek o setleri silerdi.
  const draft = stored?.value as Stored | undefined
  const draftIds = new Set(draft?.rows.map((r) => r.id))
  const state = draft && !(base?.sets ?? []).some((s) => !draftIds.has(s.id)) ? draft : undefined
  // Gecerli taslak yoksa sunucudaki setler esas: sohbetten yazilan seans da gorunur.
  const current: Stored = state ?? {
    workoutId: base?.id ?? crypto.randomUUID(),
    rows: base?.sets?.length
      ? fromServer(day.exercises, base.sets, history, date, () => crypto.randomUUID())
      : prefill(day.exercises, history, date, () => crypto.randomUUID()),
  }

  const save = async (change: (rows: LogRow[]) => LogRow[], sync: boolean): Promise<void> => {
    // Kilo yazilip hemen ✓'ya dokununca ekran henuz yenilenmemis olur: degisiklik kayitli satirlara uygulanir.
    const next = await db.transaction('rw', db.settings, async () => {
      const saved = (await db.settings.get(key(date)))?.value as Stored | undefined
      const same = saved?.rows.length === current.rows.length && saved.rows.every((r, j) => r.id === current.rows[j]!.id)
      const value: Stored = { ...current, rows: change(same ? saved.rows : current.rows) }
      await db.settings.put({ key: key(date), value })
      return value
    })
    if (!sync) return
    const existing = today.find((w) => w.id === next.workoutId) ?? base
    // ponytail: isareti geri alinan set sunucuda kalir (POST yalniz upsert eder);
    // salonda nadir, gerekirse exercise_set DELETE ucu eklenir.
    await upsertWorkout(buildWorkout(next.workoutId, date, next.rows, existing))
  }

  const update = (i: number, change: (row: LogRow) => LogRow, sync: boolean) =>
    void save((rows) => rows.map((r, j) => (j === i ? change(r) : r)), sync)

  // Kalan setler yeni harekete gecer; haftalik plan degismez, yalniz bu gun.
  const swap = async (from: string, to: string): Promise<void> => {
    const list = day.exercises!
    const doneSets = current.rows.filter((r) => r.exercise_id === from && !r.warmup && r.done_at !== null).length
    const next = swapRest(list, from, to, doneSets)
    const entry = next.find((e) => e.id === to)
    setPicking(null)
    if (!entry || next === list) return
    await db.transaction('rw', db.settings, async () => {
      await saveDayExercises(date, next)
      await db.settings.put({
        key: key(date),
        value: { ...current, rows: swapRows(current.rows, from, entry, history, date, () => crypto.randomUUID()) },
      })
    })
    if (isPlaying(from)) playExercise(find(to))
  }

  const work = current.rows.filter((r) => !r.warmup)
  const doneCount = work.filter((r) => r.done_at !== null).length
  const ids = [...new Set(current.rows.map((r) => r.exercise_id))]
  /** Yapilmamis seti olan planli hareket degisebilir; o gun zaten olan hareket secenek olmaz. */
  const canSwap = (id: string): boolean =>
    day.exercises!.some((e) => e.id === id) && current.rows.some((r) => r.exercise_id === id && r.done_at === null)
  const picked = picking === null ? null : find(picking)
  const others = picking === null ? [] : alternatives(picking).filter((e) => !ids.includes(e.id))

  return (
    <Card id="seans" title={`Seans ${day.label ?? ''}`} collapsible defaultOpen
      summary={`${doneCount}/${work.length} set`}>
      <div className="space-y-4">
        {ids.map((exId) => (
          <div key={exId}>
            <div className="mb-1 flex items-center gap-1">
              <p className="min-w-0 flex-1 text-sm text-ink-dim">{find(exId)?.name ?? exId}</p>
              {find(exId)?.video && (
                <button type="button" aria-label={`${find(exId)!.name} videosu`} onClick={() => playExercise(find(exId))}
                  className="flex size-11 shrink-0 items-center justify-center rounded-field bg-glass-inset text-ink-dim active:bg-glass-strong">
                  <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-current"><path d="M7 4.5v15l12.5-7.5z" /></svg>
                </button>
              )}
              {canSwap(exId) && (
                <button type="button" onClick={() => setPicking(exId)}
                  className="min-h-11 shrink-0 rounded-field bg-glass-inset px-3 text-xs text-ink-dim active:bg-glass-strong">
                  Değiştir
                </button>
              )}
            </div>
            {current.rows.map((row, i) =>
              row.exercise_id !== exId ? null : (
                <div key={row.id} className={`flex items-center gap-1 text-sm tabular-nums ${row.warmup ? 'opacity-60' : ''}`}>
                  <span className="w-5 text-ink-faint" title={row.warmup ? 'Rampa seti, çalışma setine sayılmaz' : undefined}>
                    {row.warmup ? `R${row.set_no}` : row.set_no}
                  </span>
                  <Step label="ağırlık azalt" onClick={() => update(i, (r) => bump(r, 'weight_kg', -1), row.done_at !== null)}>−</Step>
                  <Kg key={row.weight_kg} row={row} onType={(kg) => void save((rows) => typeWeight(rows, i, kg), row.done_at !== null)} />
                  <Step label="ağırlık artır" onClick={() => update(i, (r) => bump(r, 'weight_kg', 1), row.done_at !== null)}>+</Step>
                  <Step label="tekrar azalt" onClick={() => update(i, (r) => bump(r, 'reps', -1), row.done_at !== null)}>−</Step>
                  <span className="w-8 text-center">{row.reps ?? '–'}</span>
                  <Step label="tekrar artır" onClick={() => update(i, (r) => bump(r, 'reps', 1), row.done_at !== null)}>+</Step>
                  <button
                    type="button"
                    aria-label={row.done_at ? 'seti geri al' : 'set yapıldı'}
                    onClick={() => update(i, (r) => ({ ...r, done_at: row.done_at ? null : new Date().toISOString() }), true)}
                    className={`ml-auto min-h-11 min-w-11 rounded-field ${row.done_at ? 'bg-work text-bg' : 'bg-glass-inset text-ink-faint'}`}
                  >
                    ✓
                  </button>
                </div>
              ),
            )}
            {canSwap(exId) && variants(exId).length > 0 && (
              <div role="group" aria-label="Tutuş ve alet" className="mt-1.5 flex flex-wrap gap-1.5">
                {variants(exId).filter((v) => v.id === exId || !ids.includes(v.id)).map((v) => (
                  <button key={v.id} type="button" aria-pressed={v.id === exId}
                    onClick={() => v.id !== exId && void swap(exId, v.id)}
                    className={`min-h-11 rounded-pill px-3.5 text-xs ${
                      v.id === exId ? 'bg-glass-strong text-ink ring-1 ring-a1' : 'bg-glass-inset text-ink-dim active:bg-glass-strong'
                    }`}>
                    {v.variant!.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <Sheet open={picked !== null} onClose={() => setPicking(null)} title="Yalnız bugün değişir">
        {picked && (
          <>
            <ul>
              {others.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => void swap(picked.id, e.id)}
                    className="flex min-h-12 w-full flex-col justify-center rounded-field px-2 py-1.5 text-left active:bg-glass">
                    <span className="text-sm">{e.name}</span>
                    <span className="text-xs text-ink-dim">
                      {e.primary_tr.join(', ')}
                      {e.secondary_tr.length > 0 && ` · etkilenen: ${e.secondary_tr.join(', ')}`}
                    </span>
                  </button>
                </li>
              ))}
              {others.length === 0 && <li className="px-2 py-3 text-sm text-ink-dim">Bu hareketin yerine geçecek başka hareket yok.</li>}
            </ul>
            <Exercise ex={picked} />
          </>
        )}
      </Sheet>
    </Card>
  )
}

/** Kilo dokununca yazilir; +/− ince ayar. */
function Kg({ row, onType }: { row: LogRow; onType: (kg: number | null) => void }) {
  const [text, setText] = useState(numText(row.weight_kg))
  const commit = () => {
    const kg = parseNum(text)
    if (kg === row.weight_kg) return
    if ((kg === null && text !== '') || (kg !== null && kg > 999)) return setText(numText(row.weight_kg))
    onType(kg)
  }
  return (
    <label className="flex h-11 w-16 items-center justify-center gap-0.5">
      <NumInput decimal value={text} onValue={setText} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        aria-label={`${row.set_no}. set ağırlığı`} placeholder="–" className="h-9 w-10 min-w-0 rounded-sm bg-transparent text-right outline-none focus:bg-glass-strong" />
      kg
    </label>
  )
}

function Step({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="min-h-11 w-8 rounded-field bg-glass-inset text-ink-dim active:bg-glass-strong">
      {children}
    </button>
  )
}
