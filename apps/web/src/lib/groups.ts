import type { Muscle } from './muscleHeat'

/** Ajanda duz ASCII, saat Ingilizce yaziyor; ayni bolge iki ayri kas sayiliyordu. */
const TR: Record<string, Muscle> = {
  legs: 'bacak', chest: 'göğüs', gogus: 'göğüs', back: 'sırt', shoulders: 'omuz', arms: 'kol', core: 'karın',
}

export const groupsTr = (groups: string[]): string[] => [...new Set(groups.map((g) => TR[g] ?? g))]
