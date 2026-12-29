/**
 * Sayi alanlari metin kutusudur. type="number" ondalik ayracini telefonun diline gore
 * seciyor: Ingilizce telefonda "105,4" yazinca virgul yutulup 1054 kg kaydediliyordu.
 */

/** Yazilirken: rakam ve tek ayrac kalir, nokta virgul olur. */
export function cleanNum(text: string, decimal: boolean): string {
  if (!decimal) return text.replace(/\D/g, '')
  const [whole = '', ...rest] = text.replaceAll('.', ',').replace(/[^\d,]/g, '').split(',')
  return rest.length === 0 ? whole : `${whole},${rest.join('')}`
}

/** Bos ya da sayi olmayan metin null. */
export function parseNum(text: string): number | null {
  const trimmed = text.trim().replace(',', '.')
  const n = Number(trimmed)
  return trimmed === '' || !Number.isFinite(n) ? null : n
}

export const numText = (n: number | null | undefined): string => (n == null ? '' : String(n).replace('.', ','))

/** Sunucunun kabul ettigi araliklar (api/routes.ts); disi yazim hatasidir. */
export const RANGE = { weight_kg: [20, 400], waist_cm: [40, 200], steps: [0, 200_000], bp_systolic: [50, 260], bp_diastolic: [30, 160], pulse: [30, 220] } as const

export type Range = readonly [number, number]

/** Aralik disiysa ekrana yazilacak cumle; uygunsa (ya da bossa) null. */
export const rangeError = (label: string, n: number | null, [min, max]: Range): string | null =>
  n === null || (n >= min && n <= max) ? null : `${label} ${min}–${max} arasında olmalı.`
