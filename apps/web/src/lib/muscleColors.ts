import { useSyncExternalStore } from 'react'

import type { Tone } from './muscleHeat'

/** `pick`: figurde dokunulan kas. */
export type ColorRole = Tone | 'pick'

/** Yedi neon: hepsi koyu zeminde okunur, ustundeki koyu yazi da okunur. */
export const NEON = {
  red: { label: 'Kırmızı', hex: '#ff2d3f' },
  orange: { label: 'Turuncu', hex: '#ff8a00' },
  yellow: { label: 'Sarı', hex: '#ffe600' },
  green: { label: 'Yeşil', hex: '#2bff4e' },
  blue: { label: 'Mavi', hex: '#1ea7ff' },
  purple: { label: 'Mor', hex: '#b45cff' },
  pink: { label: 'Pembe', hex: '#ff3dbb' },
} as const
export type Neon = keyof typeof NEON
export type MuscleColors = Record<ColorRole, Neon>

export const COLOR_ROLES: { role: ColorRole; label: string }[] = [
  { role: 'work', label: 'Çalışan' },
  { role: 'assist', label: 'Etkilenen' },
  { role: 'due', label: 'Çalışması gereken' },
  { role: 'pick', label: 'Dokunduğun' },
  { role: 'load', label: 'Yük binen' },
]

const DEFAULTS: MuscleColors = { work: 'red', assist: 'orange', due: 'green', pick: 'blue', load: 'purple' }
const KEY = 'wellness.muscle_colors'

/** Bozuk, eksik ya da ayni rengi iki kez tasiyan kayit varsayilana duser. */
export function parseColors(raw: string | null): MuscleColors {
  try {
    const saved = JSON.parse(raw ?? '{}') as Partial<MuscleColors> | null
    const colors = COLOR_ROLES.map(({ role }) => saved?.[role])
    if (colors.every((c) => c !== undefined && Object.hasOwn(NEON, c)) && new Set(colors).size === colors.length) return saved as MuscleColors
  } catch {
    // okunamayan kayit: varsayilan
  }
  return DEFAULTS
}

/** Renk baska durumdaysa ikisi yer degistirir: iki durum hicbir zaman ayni renkte olmaz. */
export function withColor(colors: MuscleColors, role: ColorRole, color: Neon): MuscleColors {
  const other = COLOR_ROLES.find((r) => colors[r.role] === color)?.role
  return { ...colors, ...(other && { [other]: colors[role] }), [role]: color }
}

// Tema gibi telefona aittir, sunucuya gitmez.
let current: MuscleColors = DEFAULTS
const listeners = new Set<() => void>()

export function applyColors(colors: MuscleColors = parseColors(localStorage.getItem(KEY))): void {
  current = colors
  for (const { role } of COLOR_ROLES) document.documentElement.style.setProperty(`--color-muscle-${role}`, NEON[colors[role]].hex)
  for (const notify of listeners) notify()
}

export function saveColors(colors: MuscleColors): void {
  localStorage.setItem(KEY, JSON.stringify(colors))
  applyColors(colors)
}

export const useMuscleColors = (): MuscleColors =>
  useSyncExternalStore((notify) => {
    listeners.add(notify)
    return () => listeners.delete(notify)
  }, () => current)
