import { type ReactNode, useState } from 'react'

import { useBack } from '../lib/back'
import { toLocalDate } from '../lib/date'
import { parseNum, RANGE, rangeError } from '../lib/num'
import type { Goal } from '../lib/profile'
import { saveProgram } from '../lib/program'
import { type Answers, byWeek, type Level, merge, MINUTES, type Sore, START, WEEKS } from '../lib/programBuild'
import { saveDaily } from '../lib/store'
import { Chip } from './Chip'
import { NumInput } from './Field'
import { WeekList } from './WeekList'

const GOALS: { value: Goal; label: string; hint: string }[] = [
  { value: 'cut', label: 'Kilo vermek', hint: 'Ağırlık günleri, aralarında yürüyüş' },
  { value: 'gain', label: 'Kas yapmak', hint: 'Her hafta biraz daha fazla' },
  { value: 'maintain', label: 'Formda kalmak', hint: 'Dengeli, tüm vücut' },
]
const LEVELS: { value: Level; label: string; hint: string }[] = [
  { value: 'new', label: 'Yeni başlıyorum', hint: 'Hiç yapmadım ya da 6 aydan uzun ara verdim' },
  { value: 'some', label: 'Ara sıra yaptım', hint: 'Hareketleri az çok biliyorum' },
  { value: 'steady', label: 'Düzenli yapıyorum', hint: 'En az 6 aydır, haftada 2 ve üstü' },
]
const SORE: { value: Sore; label: string }[] = [
  { value: 'bel', label: 'Bel' }, { value: 'diz', label: 'Diz' }, { value: 'omuz', label: 'Omuz' },
]
/** Haftada n gun -> ilk onerilen gunler. */
const SPREAD = [[], [1], [1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6, 0]]
const DAYS = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct']

function Choice({ label, hint, selected, onPick }: { label: string; hint: string; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onPick}
      className={`flex min-h-16 w-full flex-col justify-center rounded-card border px-4 py-3 text-left ${selected ? 'border-a1 bg-glass-strong' : 'border-edge-soft bg-surface active:bg-glass-strong'}`}>
      <span className="text-lg">{label}</span>
      <span className="text-sm text-ink-dim">{hint}</span>
    </button>
  )
}

/** Tek satirda esit kutular: gun sayisi, hafta, dakika. */
function Boxes<T extends number>({ label, values, isOn, text = String, onPick }: {
  label: string; values: readonly T[]; isOn: (v: T) => boolean; text?: (v: T) => string; onPick: (v: T) => void
}) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-2 text-sm text-ink-dim">{label}</p>
      <div className="flex gap-1.5">
        {values.map((v) => (
          <button key={v} type="button" aria-pressed={isOn(v)} onClick={() => onPick(v)}
            className={`min-h-12 min-w-0 flex-1 rounded-field text-sm tabular-nums ${isOn(v) ? 'bg-a1 text-solid' : 'bg-glass-inset text-ink-dim active:bg-glass-strong'}`}>
            {text(v)}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Bes kisa soru, sonra hazir hafta. `from`: var olan programin cevaplariyla acilir. */
export function Setup({ from = START, onDone, onCancel }: { from?: Answers; onDone: () => void; onCancel?: () => void }) {
  // Eski programda elle degisen hareketler korunur; cevaplar yeniden sorulur.
  const [a, setA] = useState<Answers>(from)
  const [step, setStep] = useState(0)
  const [weight, setWeight] = useState('')
  const [health, setHealth] = useState<'ok' | 'ask' | 'cleared' | null>(null)
  const set = (change: Partial<Answers>) => setA((now) => merge(now, change))
  const back = step > 0 ? () => setStep(step - 1) : onCancel
  useBack(back !== undefined, () => back?.())

  const kg = parseNum(weight)
  const bad = rangeError('Kilo', kg, RANGE.weight_kg)
  const toggle = (day: number) =>
    set({ weekdays: a.weekdays.includes(day) ? a.weekdays.filter((d) => d !== day) : [...a.weekdays, day] })

  const start = async () => {
    await saveProgram(a)
    if (kg !== null) await saveDaily(toLocalDate(), { weight_kg: kg })
    onDone()
  }

  const steps: { title: string; ready: boolean; body: ReactNode }[] = [
    {
      title: 'Hedefin ne?',
      ready: !bad,
      body: (
        <>
          {GOALS.map((g) => <Choice key={g.value} {...g} selected={a.goal === g.value} onPick={() => set({ goal: g.value })} />)}
          <label className="flex items-center justify-between gap-3 pt-2">
            <span className="text-sm text-ink-dim">Kilon (istersen)</span>
            <span className="flex items-baseline gap-2">
              <NumInput decimal value={weight} onValue={setWeight}
                className="w-24 rounded-field bg-glass-inset px-3 py-2 text-right text-lg tabular-nums outline-none focus:ring-2 focus:ring-a1" />
              <span className="text-sm text-ink-dim">kg</span>
            </span>
          </label>
          {bad && <p role="alert" className="text-right text-xs text-load">{bad}</p>}
        </>
      ),
    },
    {
      title: 'Spor geçmişin?',
      ready: true,
      body: LEVELS.map((l) => <Choice key={l.value} {...l} selected={a.level === l.value} onPick={() => set({ level: l.value })} />),
    },
    {
      title: 'Haftada kaç gün?',
      ready: true,
      body: (
        <>
          <Boxes label="Gün sayısı" values={[1, 2, 3, 4, 5, 6, 7]} isOn={(n) => a.weekdays.length === n} onPick={(n) => set({ weekdays: SPREAD[n] })} />
          <Boxes label="Hangi günler" values={byWeek([0, 1, 2, 3, 4, 5, 6])} isOn={(d) => a.weekdays.includes(d)} text={(d) => DAYS[d]!} onPick={toggle} />
          {a.level === 'new' && a.weekdays.length > 3 && (
            <p className="text-sm text-ink-dim">Yeni başlarken haftada en çok 3 gün ağırlık koyuyoruz. Kalan günler yürüyüş olur.</p>
          )}
        </>
      ),
    },
    {
      title: 'Ne kadar sürsün?',
      ready: true,
      body: (
        <>
          <Boxes label="Program, hafta" values={WEEKS} isOn={(w) => a.weeks === w} onPick={(weeks) => set({ weeks })} />
          <Boxes label="Bir antrenman, dakika" values={MINUTES} isOn={(m) => a.minutes === m} onPick={(minutes) => set({ minutes })} />
        </>
      ),
    },
    {
      title: 'Dikkat edelim mi?',
      ready: health === 'ok' || health === 'cleared',
      body: (
        <>
          <p className="text-sm text-ink-dim">Ağrıyan yerin varsa seç, onu zorlayan hareketleri çıkaralım.</p>
          <div className="flex gap-2">
            {SORE.map((s) => (
              <Chip key={s.value} label={s.label} selected={a.sore.includes(s.value)}
                onToggle={() => set({ sore: a.sore.includes(s.value) ? a.sore.filter((x) => x !== s.value) : [...a.sore, s.value] })} />
            ))}
          </div>
          <p className="pt-3 text-sm">Kalp hastalığı, egzersizde göğüs ağrısı, bayılma, gebelik ya da hekiminin koyduğu bir hareket kısıtı var mı?</p>
          <div className="flex gap-2">
            {([['ok', 'Yok'], ['ask', 'Var']] as const).map(([value, label]) => {
              const on = value === 'ok' ? health === 'ok' : health === 'ask' || health === 'cleared'
              return (
                <button key={value} type="button" aria-pressed={on} onClick={() => setHealth(value)}
                  className={`min-h-12 flex-1 rounded-field text-sm ${on ? 'bg-glass-strong ring-1 ring-a1' : 'bg-glass-inset text-ink-dim'}`}>
                  {label}
                </button>
              )
            })}
          </div>
          {(health === 'ask' || health === 'cleared') && (
            <div className="rounded-card bg-glass p-4 text-sm">
              <p>Başlamadan önce hekiminle görüş. Onay verdiyse devam edebilirsin.</p>
              <label className="mt-2 flex min-h-11 items-center gap-3">
                <input type="checkbox" checked={health === 'cleared'} onChange={(e) => setHealth(e.target.checked ? 'cleared' : 'ask')} className="size-5 accent-a1" />
                Hekimim onayladı
              </label>
            </div>
          )}
          <p className="text-xs text-ink-dim">Bu sorunun cevabı kaydedilmez.</p>
        </>
      ),
    },
    {
      title: 'Programın hazır',
      ready: true,
      body: (
        <>
          <p className="text-sm text-ink-dim">{a.weeks} hafta. Başladıktan sonra hareketleri değiştirebilir, yazarak düzelttirebilirsin.</p>
          <WeekList answers={a} />
        </>
      ),
    },
  ]
  const now = steps[step]!
  const last = step === steps.length - 1

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[calc(1rem+var(--safe-top))] pb-[max(1rem,var(--safe-bottom))]">
      <div className="flex h-11 items-center gap-3">
        {back && (
          <button type="button" aria-label="Geri" onClick={back} className="-ml-2 flex size-11 items-center justify-center rounded-field text-lg text-ink-dim active:bg-glass">‹</button>
        )}
        <div role="progressbar" aria-label="Kurulum" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} className="flex flex-1 gap-1">
          {steps.map((s, i) => <span key={s.title} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-a1' : 'bg-glass-strong'}`} />)}
        </div>
      </div>
      <h1 className="mt-4 mb-5 text-2xl font-semibold tracking-tight">{now.title}</h1>
      <div className="flex flex-1 flex-col gap-3">{now.body}</div>
      <div className="sticky bottom-0 -mx-4 bg-linear-to-t from-bg via-bg/90 to-transparent px-4 pt-6 pb-[max(0.5rem,var(--safe-bottom))]">
        <button type="button" disabled={!now.ready} onClick={() => { if (last) void start(); else { setStep(step + 1); window.scrollTo(0, 0) } }}
          className="min-h-13 w-full rounded-pill bg-a1 text-lg font-medium text-solid disabled:opacity-40">
          {last ? 'Başla' : 'Devam'}
        </button>
      </div>
    </div>
  )
}
