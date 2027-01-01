import { useLiveQuery } from 'dexie-react-hooks'

import { toLocalDate } from './date'
import { db } from './db'
import { type Answers, buildWeek, groupsOf, type ProgramState } from './programBuild'
import { saveSplit } from './split'
import { dayKey } from './workoutPlan'

/** Kayitli program; yoksa null, okunurken undefined. */
export function useProgram(): ProgramState | null | undefined {
  return useLiveQuery(async () => ((await db.settings.get('program'))?.value as ProgramState | undefined) ?? null, [])
}

/** Cevaplari kaydeder ve haftayi yeniden yazar. `start` verilmezse program bugun baslar. */
export async function saveProgram(answers: Answers, start = toLocalDate()): Promise<void> {
  await db.settings.bulkPut([
    { key: 'program', value: { answers, start } satisfies ProgramState },
    { key: 'workout_plan', value: Object.fromEntries(buildWeek(answers).map((d) => [d.weekday, d])) },
  ])
  await saveSplit(groupsOf(answers))
  // Bugunun eski hareketleri kalmasin; isaretlenmis seti olan seansa dokunulmaz.
  const today = toLocalDate()
  const log = (await db.settings.get(`session_log:${today}`))?.value as { rows: { done_at: string | null }[] } | undefined
  if (!log?.rows.some((r) => r.done_at !== null)) await db.settings.bulkDelete([dayKey(today), `session_log:${today}`])
}
