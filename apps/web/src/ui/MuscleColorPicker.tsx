import { COLOR_ROLES, NEON, type Neon, saveColors, useMuscleColors, withColor } from '../lib/muscleColors'
import { BACK } from '../lib/muscleFrame'
import type { Heat } from '../lib/muscleHeat'
import { MuscleFigure } from './MuscleFigure'

/** Her renkten en az bir kas, iki yuzde de. */
const SAMPLE: Heat = {
  chest: { role: 'work', done: 1 },
  lats: { role: 'work', done: 1 },
  shoulders: { role: 'assist', done: 1 },
  triceps: { role: 'assist', done: 1 },
  quadriceps: { role: 'work', done: 0 },
  hamstrings: { role: 'work', done: 0 },
  'lower back': { role: 'load', done: 1 },
}

/** Durum basina yedi neondan biri. Baska durumda kullanilan renk secilince ikisi yer degistirir. */
export function MuscleColorPicker() {
  const colors = useMuscleColors()
  return (
    <div>
      <div className="flex justify-center gap-4 py-2">
        <MuscleFigure heat={SAMPLE} frame={0} picked="abdominals" className="h-44" />
        <MuscleFigure heat={SAMPLE} frame={BACK} className="h-44" />
      </div>
      {COLOR_ROLES.map(({ role, label }) => (
        <div key={role} role="group" aria-label={`${label} kas rengi`} className="mt-2">
          <p className="text-sm text-ink-dim">
            {label}: <span className="text-ink">{NEON[colors[role]].label.toLocaleLowerCase('tr')}</span>
          </p>
          <div className="-mx-2 grid grid-cols-7">
            {(Object.keys(NEON) as Neon[]).map((c) => (
              <button key={c} type="button" aria-label={NEON[c].label} aria-pressed={colors[role] === c}
                onClick={() => saveColors(withColor(colors, role, c))}
                className="flex min-h-11 items-center justify-center">
                <span style={{ backgroundColor: NEON[c].hex }}
                  className={`size-7 rounded-full ${colors[role] === c ? 'outline-2 outline-offset-3 outline-ink' : ''}`} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
