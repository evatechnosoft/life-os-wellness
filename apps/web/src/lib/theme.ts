/** Gorunum telefona aittir, sunucuya gitmez. Ilk cizimden once okunmasi icin localStorage. */
export type Theme = 'graffiti' | 'plain'

const KEY = 'wellness.theme'

export const getTheme = (): Theme => (localStorage.getItem(KEY) === 'plain' ? 'plain' : 'graffiti')

export function applyTheme(theme: Theme = getTheme()): void {
  localStorage.setItem(KEY, theme)
  document.documentElement.dataset.theme = theme
}
