import { useState } from 'react'

import { toLocalDate } from '../lib/date'
import { db } from '../lib/db'

export interface SegmentedOption<T extends string> {
  value: T
  label: string
}

/** 2-4 secenekli tercih icin `select` yerine tek bakista secenek (PLAN-UI S11-5). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: readonly SegmentedOption<T>[]
  onChange: (value: T) => void
}) {
  return (
    <div role="group" className="inline-flex rounded-pill bg-glass-inset p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-10 rounded-pill px-3 text-xs ${
            option.value === value ? 'bg-glass-strong text-ink' : 'text-ink-faint'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Yikici islem tek basina, en altta ve iki adimli onayla (PLAN-UI S3).
 * `db.delete()` YALNIZ bu cihazi temizler; sunucu baglıysa acilista `pullRange`
 * son 30 gunu geri ceker. Etiket bu yuzden "tum veri" demiyor - yalan olurdu.
 */
export function DangerZone() {
  const [armed, setArmed] = useState(false)

  const click = () => {
    if (!armed) {
      setArmed(true)
      return
    }
    void db.delete().then(() => location.reload())
  }

  return (
    <button
      type="button"
      onClick={click}
      onBlur={() => setArmed(false)}
      className="mt-6 min-h-11 w-full rounded-field bg-glass-inset px-4 py-3 text-sm text-a3"
    >
      {armed
        ? 'Emin misin? Bu cihazdaki kayıtlar gider — silmek için tekrar dokun'
        : 'Bu cihazdaki veriyi sil'}
    </button>
  )
}

export async function exportJson(): Promise<void> {
  const [daily_log, workout, retro, notes, wearable, meal, chat] = await Promise.all([
    db.daily_log.toArray(),
    db.workout.toArray(),
    db.retro.toArray(),
    db.note_log.toArray(),
    db.wearable.toArray(),
    db.meal.toArray(),
    db.chat.toArray(),
  ])
  // Fotograflar Blob; JSON'a giremez, yerine boyutu yaziliyor.
  const meals = meal.map(({ photo, ...rest }) => ({ ...rest, photo_bytes: photo instanceof Blob ? photo.size : 0 }))
  const blob = new Blob(
    [JSON.stringify({ exported_at: new Date().toISOString(), daily_log, workout, retro, notes, wearable, meals, chat }, null, 2)],
    { type: 'application/json' },
  )
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `wellness-${toLocalDate()}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export function Credits() {
  return (
  <p className="px-4 pb-4 pt-2 text-xs text-ink-faint">
    Kas figürü: Écorché (github.com/Charleeh/ecorche), CC BY-SA 4.0. Kaynakları BodyParts3D, © The Database Center for
    Life Science, CC BY 4.0 ve Z-Anatomy, Gauthier Kervyn, CC BY-SA 4.0. Gruplanıp yeniden işlendi.
  </p>
  )
}
