import { groupHeat, MUSCLES, type Muscle } from '../lib/muscleHeat'
import { BACK } from '../lib/muscleFrame'
import { MuscleFigure } from './MuscleFigure'

/** Kas grubu secimi: dugmeye dokun, figurde yansin. Iki yuz birden durur, cevirmek gerekmez. */
export function BodyPicker({ selected, onToggle }: { selected: string[]; onToggle: (muscle: Muscle) => void }) {
  const heat = groupHeat(selected)
  return (
    <div className="mt-3 flex items-center gap-4">
      <div className="flex shrink-0 gap-1">
        <MuscleFigure heat={heat} frame={0} className="h-40" />
        <MuscleFigure heat={heat} frame={BACK} className="h-40" />
      </div>
      <div role="group" aria-label="Çalışılan bölge" className="grid flex-1 grid-cols-2 gap-1.5">
        {MUSCLES.map((m) => {
          const on = selected.includes(m)
          return (
            <button key={m} type="button" aria-pressed={on} onClick={() => onToggle(m)}
              className={`min-h-11 rounded-field text-sm ${on ? 'bg-muscle-work font-medium text-solid' : 'bg-glass-inset text-ink-dim active:bg-glass-strong'}`}>
              {m}
            </button>
          )
        })}
      </div>
    </div>
  )
}
