import { COLOR_ROLES, NEON, type Neon, saveColors, useMuscleColors, withColor } from '../lib/muscleColors'
import { BACK } from '../lib/muscleFrame'
import type { Heat } from '../lib/muscleHeat'
import { MIN_OPACITY, saveLook, useMuscleLook } from '../lib/muscleLook'
import { FigureBodyPicker } from './FigureBodyPicker'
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
  const look = useMuscleLook()
  return (
    <div>
      <div className="flex justify-center gap-4 py-2">
        <MuscleFigure heat={SAMPLE} frame={0} picked="abdominals" className="h-44" />
        <MuscleFigure heat={SAMPLE} frame={BACK} className="h-44" />
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-sm text-ink-dim">Figür</span>
        <FigureBodyPicker />
      </div>
      <label className="flex min-h-11 items-center justify-between gap-3">
        <span className="text-sm text-ink-dim">Cam figür</span>
        <input type="checkbox" checked={look.glass} onChange={(e) => saveLook({ ...look, glass: e.target.checked })} className="size-6 accent-[var(--color-muscle-work)]" />
      </label>
      {([['opacity', 'Renk opaklığı', MIN_OPACITY], ['glow', 'Parlama', 0]] as const).map(([key, label, min]) => (
        <label key={key} className="flex items-center gap-3 text-sm text-ink-dim">
          <span className="w-28 shrink-0">{label}</span>
          <input type="range" min={min} max={1} step={0.05} value={look[key]} onChange={(e) => saveLook({ ...look, [key]: Number(e.target.value) })}
            className="h-11 min-w-0 flex-1 accent-[var(--color-muscle-work)]" />
          <span className="w-10 text-right tabular-nums text-ink">%{Math.round(look[key] * 100)}</span>
        </label>
      ))}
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
