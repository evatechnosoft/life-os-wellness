import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'

import { toLocalDate } from '../lib/date'
import { db } from '../lib/db'
import { alternatives, find } from '../lib/exercises'
import { saveProgram } from '../lib/program'
import { dropMove, programPrompt, PROGRAM_SYSTEM, QUICK, readAnswer, RED_FLAG, redFlag, swapMove } from '../lib/programAi'
import { type Answers, changes, merge, PHASE_TEXT, phaseOf, type ProgramState, weekOf } from '../lib/programBuild'
import { AI_KEY, AI_TEXT } from './AiConsent'
import { Chip } from './Chip'
import { Exercise } from './Exercise'
import { Sheet } from './Sheet'
import { WeekList } from './WeekList'

/** Haftalik program: evre, konusarak duzeltme, gunler. */
export function Program({ program, onNew }: { program: ProgramState; onNew: () => void }) {
  const { answers, start } = program
  const [moving, setMoving] = useState<string | null>(null)
  const week = weekOf(program, toLocalDate())
  const phase = week === null ? undefined : phaseOf(week, answers.weeks)
  const picked = moving === null ? null : find(moving)
  const apply = (next: Answers) => { setMoving(null); void saveProgram(next, start) }

  return (
    <section className="flex flex-col gap-3 pt-2">
      <header className="glass-card p-4">
        <h2 className="text-2xl font-semibold">{week === null ? 'Program bitti' : `Hafta ${week} / ${answers.weeks}`}</h2>
        <div aria-hidden className="mt-3 flex gap-1">
          {Array.from({ length: answers.weeks }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${week === null || i < week ? 'bg-a1' : 'bg-glass-strong'}`} />)}
        </div>
        <p className="mt-3 text-sm text-ink-dim">{phase ? PHASE_TEXT[phase] : 'Eline sağlık. Yenisini kurarken bu cevaplardan başlayabilirsin.'}</p>
        {week === null && <button type="button" onClick={onNew} className="mt-3 min-h-12 w-full rounded-pill bg-a1 text-sm font-medium text-solid">Yeni program kur</button>}
      </header>

      {week !== null && <Adjust answers={answers} onApply={apply} />}
      <WeekList answers={answers} phase={phase} onMove={setMoving} />

      <Sheet open={picked !== null} onClose={() => setMoving(null)} title="Programda değiştir">
        {picked && (
          <>
            <ul>
              {alternatives(picked.id).slice(0, 6).map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => apply(swapMove(answers, picked.id, e.id))}
                    className="flex min-h-12 w-full flex-col justify-center rounded-field px-2 py-1.5 text-left active:bg-glass">
                    <span className="text-sm">{e.name}</span>
                    <span className="text-xs text-ink-dim">{e.equipment_tr} · {e.primary_tr.join(', ')}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => apply(dropMove(answers, picked.id))} className="min-h-12 w-full rounded-field px-2 text-left text-sm text-a3 active:bg-glass">Bu hareketi istemiyorum</button>
            <Exercise ex={picked} />
          </>
        )}
      </Sheet>
    </section>
  )
}

/** Once fark gosterilir, kisi onaylayinca yazilir. Dugmeler internetsiz de calisir. */
function Adjust({ answers, onApply }: { answers: Answers; onApply: (next: Answers) => void }) {
  const allowed = useLiveQuery(() => db.settings.get(AI_KEY), [])?.value === true
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [offer, setOffer] = useState<{ reply: string; next: Answers } | null>(null)
  const [before, setBefore] = useState<Answers | null>(null)
  const lines = offer ? changes(answers, offer.next) : []

  const ask = async () => {
    const wish = text.trim()
    if (wish === '') return
    setAsking(false)
    setBefore(null)
    if (redFlag(wish)) return setOffer({ reply: RED_FLAG, next: answers })
    setBusy(true)
    setOffer(null)
    try {
      const { askJson } = await import('../lib/cloudAi')
      const answer = readAnswer(await askJson(PROGRAM_SYSTEM, programPrompt(answers, wish)), answers)
      setOffer(answer ?? { reply: 'Şu an yanıt alamadım. Yukarıdaki düğmeler internetsiz de çalışır.', next: answers })
      if (answer) setText('')
    } catch {
      setOffer({ reply: 'Şu an yanıt alamadım. Yukarıdaki düğmeler internetsiz de çalışır.', next: answers })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="glass-card p-4">
      <h3 className="text-lg font-semibold">Söyle, düzeltelim</h3>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {QUICK.map((q) => {
          const next = merge(answers, q.change(answers))
          // Zaten sinirda olan dugme bir sey degistirmez, gosterilmez.
          return changes(answers, next).length === 0 ? null : (
            <Chip key={q.label} label={q.label} selected={false} onToggle={() => { setBefore(null); setOffer({ reply: q.label, next }) }} />
          )
        })}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (allowed) void ask(); else if (text.trim() !== '') setAsking(true) }}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label="Programda ne değişsin?" placeholder="Salı gelemiyorum, perşembe olsun"
          className="min-h-12 min-w-0 flex-1 rounded-pill bg-glass-inset px-4 text-sm outline-none focus:ring-2 focus:ring-a1" />
        <button type="submit" disabled={busy || text.trim() === ''} className="min-h-12 shrink-0 rounded-pill bg-a1 px-5 text-sm font-medium text-solid disabled:opacity-40">{busy ? 'Bakıyorum…' : 'Sor'}</button>
      </form>

      {asking && (
        <div className="mt-3 rounded-field bg-glass p-3 text-sm">
          <p>{AI_TEXT}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => void db.settings.put({ key: AI_KEY, value: true }).then(ask)} className="min-h-11 flex-1 rounded-pill bg-a1 text-sm font-medium text-solid">İzin ver</button>
            <button type="button" onClick={() => setAsking(false)} className="min-h-11 flex-1 rounded-pill bg-glass-strong text-sm">Vazgeç</button>
          </div>
        </div>
      )}

      <div aria-live="polite">
        {offer && (
          <div className="mt-3 rounded-field bg-glass p-3 text-sm">
            <p>{offer.reply}</p>
            {lines.length > 0 && (
              <>
                <ul className="mt-2 flex flex-col gap-1 text-ink-dim">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => { setBefore(answers); setOffer(null); onApply(offer.next) }} className="min-h-11 flex-1 rounded-pill bg-a1 text-sm font-medium text-solid">Uygula</button>
                  <button type="button" onClick={() => setOffer(null)} className="min-h-11 flex-1 rounded-pill bg-glass-strong text-sm">Vazgeç</button>
                </div>
              </>
            )}
          </div>
        )}
        {before && (
          <div className="mt-3 flex items-center justify-between text-sm text-ink-dim">
            <span>Program değişti.</span>
            <button type="button" onClick={() => { onApply(before); setBefore(null) }} className="min-h-11 px-2 text-a1">Geri al</button>
          </div>
        )}
      </div>
    </div>
  )
}
