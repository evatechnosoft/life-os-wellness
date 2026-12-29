import { useEffect, useRef } from 'react'

/** Acik katmanlar (menu, alt sayfa, ayarlar, sekme); en son acilan en ustte. */
const layers: (() => void)[] = []

export function pushLayer(close: () => void): () => void {
  layers.push(close)
  return () => {
    const at = layers.lastIndexOf(close)
    if (at >= 0) layers.splice(at, 1)
  }
}

/** Telefonun geri tusu: en ustteki katmani kapatir. Kapatacak sey yoksa false - uygulama arkaya gider. */
export function goBack(): boolean {
  const top = layers.at(-1)
  if (!top) return false
  top()
  return true
}

/** `active` oldugu surece geri tusu `close` cagirir. */
export function useBack(active: boolean, close: () => void): void {
  const latest = useRef(close)
  latest.current = close
  useEffect(() => (active ? pushLayer(() => latest.current()) : undefined), [active])
}

// MainActivity.java geri tusunda bunu cagirir.
Object.assign(globalThis, { wellnessBack: goBack })
