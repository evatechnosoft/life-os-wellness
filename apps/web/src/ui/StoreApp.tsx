import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'

import { useBack } from '../lib/back'
import { dayName, shiftDate, shortDate, toLocalDate } from '../lib/date'
import { db } from '../lib/db'
import { useProgram } from '../lib/program'
import { addWorkout, deleteWorkout } from '../lib/store'
import { applyTheme, getTheme, type Theme } from '../lib/theme'
import { useDayPlan } from '../lib/workoutPlan'
import { AI_KEY, AI_TEXT } from './AiConsent'
import { DayHeader } from './DayHeader'
import { Exercises } from './Exercises'
import { Program } from './Program'
import { Progress } from './Progress'
import { SessionLog } from './SessionLog'
import { Credits, DangerZone, exportJson, Segmented } from './SettingsParts'
import { Setup } from './Setup'
import { Sheet } from './Sheet'

const TABS = [
  { id: 'today', label: 'Bugün', d: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { id: 'program', label: 'Program', d: 'M4 5h16v14H4zM9 5v14M4 10h16' },
  { id: 'progress', label: 'İlerleme', d: 'M4 20V12M8 20V8M12 20v-4M16 20V6M20 20v-9' },
  { id: 'moves', label: 'Hareketler', d: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12' },
] as const
type TabId = (typeof TABS)[number]['id']

/** Magaza surumunun kabugu: hesap ve sunucu yok, kayitlar yalniz telefonda. */
export function StoreApp() {
  const program = useProgram()
  const [tab, setTab] = useState<TabId>('today')
  const [today, setToday] = useState(toLocalDate())
  const [pinned, setPinned] = useState<string | null>(null)
  const [move, setMove] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const [rebuild, setRebuild] = useState(false)
  const date = pinned ?? today
  const goTo = (d: string) => setPinned(d >= today ? null : d)
  const open = (id: TabId) => { setTab(id); setMove(null); window.scrollTo(0, 0) }
  useBack(pinned !== null, () => setPinned(null))
  useBack(tab !== 'today', () => open('today'))

  useEffect(() => {
    const timer = window.setInterval(() => setToday(toLocalDate()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  if (program === undefined) return null
  if (program === null || rebuild) {
    return (
      <Setup from={program?.answers} onCancel={program ? () => setRebuild(false) : undefined}
        onDone={() => { setRebuild(false); setPinned(null); open('today') }} />
    )
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header className="flex items-center justify-between px-4 pt-[calc(1rem+var(--safe-top))] pb-1">
        {tab === 'today' ? (
          <div className="-ml-2 flex items-center gap-1">
            <button type="button" aria-label="Önceki gün" onClick={() => goTo(shiftDate(date, -1))} className="flex size-11 items-center justify-center rounded-field text-ink-dim active:bg-glass">‹</button>
            <h1 className="min-w-20 text-center">
              <span className="day-title block text-lg leading-tight font-semibold tracking-tight">{shortDate(date)}</span>
              <span className="block text-xs leading-tight text-ink-dim">{dayName(date)}</span>
            </h1>
            <button type="button" aria-label="Sonraki gün" disabled={date >= today} onClick={() => goTo(shiftDate(date, 1))} className="flex size-11 items-center justify-center rounded-field text-ink-dim active:bg-glass disabled:opacity-30">›</button>
          </div>
        ) : (
          <h1 className="text-lg font-semibold tracking-tight">{TABS.find((t) => t.id === tab)!.label}</h1>
        )}
        <button type="button" aria-label="Ayarlar" onClick={() => setMenu(true)} className="-mr-2 flex size-11 items-center justify-center rounded-field text-ink-dim active:bg-glass">
          <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4" /></svg>
        </button>
      </header>

      <main className="flex-1 px-4 pb-28">
        {tab === 'today' && <Day key={date} date={date} onExercise={(id) => { open('moves'); setMove(id) }} />}
        {tab === 'program' && <Program program={program} onNew={() => setRebuild(true)} />}
        {tab === 'progress' && <Progress program={program} onDay={(d) => { goTo(d); open('today') }} />}
        {tab === 'moves' && <Exercises key={move} from={move} />}
      </main>

      <nav aria-label="Bölümler" className="glass-nav fixed inset-x-4 bottom-[max(0.75rem,var(--safe-bottom))] z-20 mx-auto flex max-w-sm p-1">
        {TABS.map((t) => (
          <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => open(t.id)}
            className={`flex min-h-13 flex-1 flex-col items-center justify-center gap-0.5 rounded-pill text-xs ${tab === t.id ? 'bg-glass-strong text-a1' : 'text-ink-dim'}`}>
            <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={t.d} /></svg>
            {t.label}
          </button>
        ))}
      </nav>

      <Options open={menu} onClose={() => setMenu(false)} onRebuild={() => { setMenu(false); setRebuild(true) }} />
    </div>
  )
}

function Day({ date, onExercise }: { date: string; onExercise: (id: string) => void }) {
  const workouts = useLiveQuery(() => db.workout.where('date').equals(date).toArray(), [date]) ?? []
  const plan = useDayPlan(date)
  const walk = workouts.find((w) => w.type === 'walk')
  return (
    <div className="space-y-3 pt-1">
      <DayHeader date={date} onExercise={onExercise} />
      <SessionLog date={date} today={workouts} />
      {plan?.day_type === 'rest' && plan.label !== 'Dinlenme' && (
        <button type="button" aria-pressed={walk !== undefined}
          onClick={() => void (walk ? deleteWorkout(walk.id) : addWorkout({ date, type: 'walk', duration_min: plan.label?.includes('20') ? 20 : 30, muscle_groups: [] }))}
          className={`min-h-13 w-full rounded-pill text-sm font-medium ${walk ? 'bg-glass-strong text-work' : 'bg-a1 text-solid'}`}>
          {walk ? 'Yürüyüş yapıldı ✓' : 'Yürüyüşü yaptım'}
        </button>
      )}
    </div>
  )
}

function Options({ open, onClose, onRebuild }: { open: boolean; onClose: () => void; onRebuild: () => void }) {
  const [theme, setTheme] = useState<Theme>(getTheme)
  const ai = useLiveQuery(() => db.settings.get(AI_KEY), [])?.value === true
  const row = 'flex min-h-12 w-full items-center justify-between gap-3 px-1 text-left text-sm'
  return (
    <Sheet open={open} onClose={onClose} title="Ayarlar">
      <button type="button" onClick={onRebuild} className={row}>Programı baştan kur<span aria-hidden className="text-ink-dim">›</span></button>
      <div className={row}>Görünüm
        <Segmented value={theme} options={[{ value: 'graffiti', label: 'Graffiti' }, { value: 'plain', label: 'Sade' }]} onChange={(next) => { applyTheme(next); setTheme(next) }} />
      </div>
      <label className={row}>Yapay zekâyla düzeltme
        <input type="checkbox" checked={ai} onChange={(e) => void db.settings.put({ key: AI_KEY, value: e.target.checked })} className="size-5 accent-a1" />
      </label>
      <p className="px-1 pb-2 text-xs text-ink-dim">{AI_TEXT}</p>
      <button type="button" onClick={() => void exportJson()} className={row}>Kayıtlarımı indir<span aria-hidden className="text-ink-dim">›</span></button>
      <p className="px-1 py-2 text-xs text-ink-dim">
        Hesap yok; programın, kilon ve antrenmanların yalnız bu cihazda durur. Uygulamayı silersen onlar da silinir. Buradaki program genel bilgidir, hekim önerisinin yerine geçmez.
      </p>
      <DangerZone />
      <Credits />
    </Sheet>
  )
}
