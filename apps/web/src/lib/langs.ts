import type { Locale } from './i18n'

/** Kilavuzun dilleri. Turkce kaynak dildir, sozlugu yoktur; digerleri yalniz secilince iner. */
export const LANGS: Record<string, { label: string; load: () => Promise<Locale | null> }> = {
  tr: { label: 'Türkçe', load: () => Promise.resolve(null) },
  en: { label: 'English', load: () => import('../locales/en').then((m) => m.en) },
}
/** Telefonun dili listede yoksa. */
const FALLBACK = 'en'
const KEY = 'guide.lang'

/** Once elle secilen, sonra telefonun dilleri sirayla. */
export function pickLang(saved: string | null, phone: readonly string[]): string {
  return [saved, ...phone].map((l) => l?.toLowerCase().split('-')[0] ?? '').find((l) => Object.hasOwn(LANGS, l)) ?? FALLBACK
}

export const currentLang = (): string => pickLang(localStorage.getItem(KEY), navigator.languages)

/** Yazilar acilista bir kez okunur; dil degisince sayfa yeniden acilir, acik hareket adreste durur. */
export function saveLang(lang: string): void {
  localStorage.setItem(KEY, lang)
  location.reload()
}
