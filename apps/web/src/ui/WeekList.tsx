import { toLocalDate } from '../lib/date'
import { nameOf } from '../lib/programAi'
import { type Answers, buildWeek, type Phase, phased } from '../lib/programBuild'
import { WEEKDAYS } from '../lib/split'

/** Programin yedi gunu. `onMove` verilirse hareketler dokunulur. */
export function WeekList({ answers, phase, onMove }: { answers: Answers; phase?: Phase; onMove?: (id: string) => void }) {
  const today = new Date(`${toLocalDate()}T12:00:00`).getDay()
  return (
    <ul className="flex flex-col gap-2">
      {buildWeek(answers).map((day) => {
        const moves = phase ? phased(day.exercises!, phase) : day.exercises!
        const isToday = phase !== undefined && day.weekday === today
        return (
          <li key={day.weekday} className={`rounded-card border px-4 py-3 ${isToday ? 'border-a1 bg-glass-strong' : 'border-edge-soft bg-surface'}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className={moves.length > 0 ? 'text-sm' : 'text-sm text-ink-dim'}>{WEEKDAYS[day.weekday]}</span>
              <span className="text-sm text-ink-dim">{day.label}</span>
            </div>
            {moves.length > 0 && (
              <ul className="mt-2 border-t border-edge-soft pt-1">
                {moves.map((e) => {
                  const row = (
                    <>
                      <span className="min-w-0 truncate">{nameOf(e.id)}</span>
                      <span className="shrink-0 tabular-nums text-ink-dim">{e.sets} set</span>
                    </>
                  )
                  return (
                    <li key={e.id}>
                      {onMove
                        ? <button type="button" onClick={() => onMove(e.id)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-sm active:bg-glass">{row}</button>
                        : <span className="flex min-h-8 items-center justify-between gap-3 text-sm">{row}</span>}
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}
