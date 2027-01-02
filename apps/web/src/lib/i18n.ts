/**
 * Ceviri. Anahtar Turkce yazinin kendisidir: sozluk yuklenmemisse (ana uygulama, Turkce kilavuz) yazi aynen kalir.
 * Yeni dil: `locales/en.ts` kopyalanip cevrilir, `langs.ts` listesine bir satir eklenir; eksigi `i18n.test.ts` soyler.
 */
export interface MoveText {
  name: string
  /** Dar listede: ad ve altindaki fark, en cok 14'er harf. */
  short: [name: string, detail: string]
  steps: string[]
  mistakes: [string, string]
  cue: string
  /** Aramada taninan baska adlar. */
  aka?: string
}

export interface Locale {
  code: string
  words: Record<string, string>
  /** Kasin aramada yazilan gunluk adlari. */
  common: Record<string, string>
  moves: Record<string, MoveText>
}

let active: Locale | null = null

export const setLocale = (locale: Locale | null): void => { active = locale }
export const langCode = (): string => active?.code ?? 'tr'

/** `{n}` gibi yerler `vars` ile dolar. */
export const t = (text: string, vars: Record<string, string | number> = {}): string =>
  Object.entries(vars).reduce((s, [name, value]) => s.replace(`{${name}}`, String(value)), active?.words[text] ?? text)
