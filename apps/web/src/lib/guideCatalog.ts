import { NOTES } from '../data/guideNotes'
import { MORE_EXERCISES } from '../data/moreExercises'
import { type Exercise, EXERCISES } from './exercises'
import type { Locale } from './i18n'

/** Kas adinin yaninda aramada yazilan gunluk karsiligi. */
const COMMON: Record<string, string> = { biceps: 'pazı ön kol', triceps: 'arka kol', lats: 'sırt', traps: 'sırt boyun', abdominals: 'core', forearms: 'ön kol bilek', abductors: 'basen', adductors: 'iç bacak' }

/**
 * Herkese acik kilavuzun katalogu: ana katalog + `MORE_EXERCISES`. Dean'e ozel isaret (`avoid`) ve uyarilar cikar,
 * `locale` verilirse yazilar o dilden gelir; fotograf yerine kendi figurumuzun resmi gelir. `{body}` yerine kadin/erkek yazilir (`mediaUrl`).
 */
export const guideCatalog = (base: Exercise[] = EXERCISES, locale: Locale | null = null): Exercise[] =>
  [...base, ...MORE_EXERCISES]
    .map(({ avoid: _, ...e }): Exercise => {
      const note = NOTES[e.id]
      const text = locale?.moves[e.id]
      const word = (w: string): string => locale?.words[w] ?? w
      const common = locale?.common ?? COMMON
      return {
        ...e,
        name: text?.name ?? e.name,
        short: text?.short,
        instructions: text?.steps ?? e.instructions,
        cue: text?.cue ?? note?.cue ?? e.cue,
        mistakes: text?.mistakes ?? note?.mistakes,
        equipment_tr: word(e.equipment === 'barbell' ? 'bar' : e.equipment_tr),
        primary_tr: e.primary_tr.map(word),
        secondary_tr: e.secondary_tr.map(word),
        aka: [(text ?? note)?.aka, ...e.primary.map((m) => common[m])].filter(Boolean).join(' '),
        media: [{ type: 'image', url: `thumbs/${e.id}-{body}.webp` }],
        focus: [],
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, locale?.code ?? 'tr'))
