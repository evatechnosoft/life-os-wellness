import type { Exercise } from './exercises'
import { musclesFor } from './sessionLog'

type Group = [name: string, ids: string[]]

/** Saatin gomulu hareket kutuphanesi: her hareket hem bolge hem alet listesinde. Okuyan: wear/.../Library.kt */
export interface WatchLibrary {
  moves: Pick<Exercise, 'id' | 'name' | 'primary' | 'secondary'>[]
  region: Group[]
  gear: Group[]
}

const GEAR: Record<string, string> = {
  dumbbell: 'dambıl', machine: 'makine', cable: 'kablo', barbell: 'bar', 'e-z curl bar': 'bar', 'body only': 'aletsiz',
}
const REGIONS = ['göğüs', 'sırt', 'omuz', 'kol', 'bacak', 'karın']
const GEARS = ['dambıl', 'bench', 'makine', 'kablo', 'bar', 'aletsiz', 'diğer']

/** Sehpada yapilan hareket hem kendi aletinde hem bench'te durur; "Machine Bench Press" oturarak yapilir. */
const onBench = (e: Exercise): boolean => /bench/i.test(e.name) || (e.equipment !== 'machine' && /bench/i.test(e.id))

export function watchLibrary(exercises: Exercise[]): WatchLibrary {
  // Once kuvvet, sonra germe/kardiyo, en sonda Dean'e onerilmeyenler.
  const rank = (e: Exercise): number => (e.avoid ? 2 : e.category === 'strength' ? 0 : 1)
  const sorted = [...exercises].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'tr'))
  const split = (names: string[], of: (e: Exercise) => string[]): Group[] =>
    names.map((n) => [n, sorted.filter((e) => of(e).includes(n)).map((e) => e.id)])
  return {
    moves: sorted.map(({ id, name, primary, secondary }) => ({ id, name, primary, secondary })),
    region: split(REGIONS, (e) => musclesFor([e.id])),
    gear: split(GEARS, (e) => [GEAR[e.equipment] ?? 'diğer', ...(onBench(e) ? ['bench'] : [])]),
  }
}
