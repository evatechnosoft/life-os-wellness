import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'

import { toLocalDate } from '../lib/date'
import { db, type Measurement } from '../lib/db'
import { dayValue, summary } from '../lib/measurements'
import { numText, parseNum, RANGE, rangeError } from '../lib/num'
import { deleteMeasurement, saveMeasurement } from '../lib/store'
import { NumInput } from './Field'
import { SwipeRow } from './SwipeRow'

/**
 * Gun ici olcum defteri. daily_log gunde tek deger tutuyordu; 23 Eyl'de ayni gun
 * alinan uc tansiyondan ikisi 6 dakika arayla 134/90 ve 128/78 cikinca ust uste
 * yazildi. Artik her olcum saatiyle duruyor, gunun degeri sabah olcumlerinin
 * ortalamasi (lib/measurements.ts) ve daily_log'a o yaziliyor.
 *
 * Giris 60 sn kuralinda: saat otomatik, dort alan da opsiyonel, tek dugme.
 */
export function Measurements({ date }: { date: string }) {
  const rows = useLiveQuery(
    () => db.measurement.where('date').equals(date).toArray(),
    [date],
  ) ?? []
  const sorted = [...rows].sort((a, b) => a.time.localeCompare(b.time))
  const value = dayValue(sorted)

  const [sys, setSys] = useState('')
  const [dia, setDia] = useState('')
  const [pulse, setPulse] = useState('')
  const [weight, setWeight] = useState('')
  // Bos = bugun icin simdi, gecmis gun icin 08:00 (sabah olcumu varsayimi).
  const [time, setTime] = useState('')
  const [busy, setBusy] = useState(false)
  // Swipe-right edit: the same four fields, written back under the row's id and time.
  const [editing, setEditing] = useState<Measurement | null>(null)

  const [error, setError] = useState<string | null>(null)

  const add = async () => {
    const row = {
      id: editing?.id ?? crypto.randomUUID(),
      date,
      // Saat alani bos birakilirsa: duzenlemede satirin saati, bugun simdi, gecmis
      // gunde 08:00. Bugun icin sormamak 60 sn kuralini korur.
      time: time || editing?.time || (date === toLocalDate() ? new Date().toTimeString().slice(0, 5) : '08:00'),
      bp_systolic: parseNum(sys),
      bp_diastolic: parseNum(dia),
      pulse: parseNum(pulse),
      weight_kg: parseNum(weight),
      note: null,
    }
    if (row.bp_systolic == null && row.bp_diastolic == null && row.pulse == null && row.weight_kg == null) return
    const bad =
      rangeError('Büyük tansiyon', row.bp_systolic, RANGE.bp_systolic) ??
      rangeError('Küçük tansiyon', row.bp_diastolic, RANGE.bp_diastolic) ??
      rangeError('Nabız', row.pulse, RANGE.pulse) ??
      rangeError('Kilo', row.weight_kg, RANGE.weight_kg)
    setError(bad)
    if (bad) return
    setBusy(true)
    try {
      await saveMeasurement(row)
      setSys('')
      setDia('')
      setPulse('')
      setWeight('')
      setTime('')
      setEditing(null)
    } finally {
      setBusy(false)
    }
  }

  const edit = (r: Measurement) => {
    setEditing(r)
    setSys(numText(r.bp_systolic))
    setDia(numText(r.bp_diastolic))
    setPulse(numText(r.pulse))
    setWeight(numText(r.weight_kg))
    setTime(r.time)
  }

  const field = (label: string, v: string, on: (s: string) => void, decimal = false) => (
    <label className="flex-1">
      <span className="block text-xs text-ink-faint">{label}</span>
      <NumInput
        decimal={decimal}
        value={v}
        onValue={on}
        className="mt-1 min-h-11 w-full rounded-field bg-glass-inset px-2 py-2 text-center text-sm outline-none focus:ring-2 focus:ring-a1"
      />
    </label>
  )

  return (
    <div>
      <p className="text-xs text-ink-faint">{summary(value)}</p>

      <div className="mt-3 flex gap-2">
        {field('büyük', sys, setSys)}
        {field('küçük', dia, setDia)}
        {field('nabız', pulse, setPulse)}
        {field('kilo', weight, setWeight, true)}
        <label className="w-20">
          <span className="block text-xs text-ink-faint">saat</span>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-field bg-glass-inset px-1 py-2 text-center text-sm outline-none focus:ring-2 focus:ring-a1"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() => void add()}
        disabled={busy || [sys, dia, pulse, weight].every((v) => v === '')}
        className="mt-3 w-full rounded-field bg-glass-strong py-3 text-sm disabled:opacity-40"
      >
        {busy ? 'Kaydediliyor…' : editing ? `${editing.time} ölçümünü güncelle` : 'Ölçümü ekle'}
      </button>

      {error && <p role="alert" className="mt-2 text-xs text-load">{error}</p>}

      {sorted.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs text-ink-dim">
          {sorted.map((r) => (
            <SwipeRow key={r.id} label={`${r.time} ölçümü`} onEdit={() => edit(r)} onDelete={() => deleteMeasurement(r.id)}>
              <div className="flex min-h-11 items-center rounded-field bg-glass-inset px-3 py-2">
                <span>
                  <b className="text-ink">{r.time}</b>{' '}
                  {r.bp_systolic != null && `${r.bp_systolic}/${r.bp_diastolic ?? '—'}`}
                  {r.pulse != null && ` · ${r.pulse} bpm`}
                  {r.weight_kg != null && ` · ${numText(r.weight_kg)} kg`}
                  {r.time <= '11:00' && <span className="ml-2 text-ink-faint">sabah</span>}
                </span>
              </div>
            </SwipeRow>
          ))}
        </ul>
      )}
    </div>
  )
}
