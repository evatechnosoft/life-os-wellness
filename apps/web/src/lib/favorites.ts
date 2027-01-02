import { useSyncExternalStore } from 'react'

const KEY = 'guide.favorites'

export function parseFavorites(raw: string | null): string[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]')
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

// Yalniz telefonda durur.
let current: string[] | null = null
const listeners = new Set<() => void>()
const read = (): string[] => (current ??= parseFavorites(localStorage.getItem(KEY)))

export function toggleFavorite(id: string): void {
  current = read().includes(id) ? read().filter((f) => f !== id) : [id, ...read()]
  localStorage.setItem(KEY, JSON.stringify(current))
  for (const notify of listeners) notify()
}

/** Kaydedilen hareketler, en yenisi basta. */
export const useFavorites = (): string[] =>
  useSyncExternalStore((notify) => {
    listeners.add(notify)
    return () => listeners.delete(notify)
  }, read)
