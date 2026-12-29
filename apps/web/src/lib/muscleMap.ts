import map from '../data/muscleMap.json'

/** Figurun izgarasi (kaynak: figur katmanlari, `make_map.py`); harf = `muscles` sirasi, nokta = kas yok. */
const GRID: Record<'front' | 'back', string[]> = map

/** Dokunulan noktadaki kas. x ve y figurun orani, 0..1. Kafa, el, ayak ve bosluk null. */
export function muscleAt(view: 'front' | 'back', x: number, y: number): string | null {
  const rows = GRID[view]
  const cell = rows[Math.floor(y * rows.length)]?.[Math.floor(x * rows[0]!.length)]
  return cell === undefined || cell === '.' ? null : map.muscles[cell.charCodeAt(0) - 97]!
}
