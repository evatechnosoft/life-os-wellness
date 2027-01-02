import { NOTES } from '../data/guideNotes'
import { MORE_EXERCISES } from '../data/moreExercises'
import { type Exercise, EXERCISES } from './exercises'

/** Kas adinin yaninda aramada yazilan gunluk karsiligi. */
const COMMON: Record<string, string> = { biceps: 'pazı ön kol', triceps: 'arka kol', lats: 'sırt', traps: 'sırt boyun', abdominals: 'core', forearms: 'ön kol bilek', abductors: 'basen', adductors: 'iç bacak' }

/**
 * Herkese acik kilavuzun katalogu: ana katalog + `MORE_EXERCISES`. Dean'e ozel isaret (`avoid`) ve uyarilar cikar,
 * fotograf yerine kendi figurumuzun resmi gelir. `{body}` yerine kadin/erkek yazilir (`mediaUrl`).
 */
export const guideCatalog = (base: Exercise[] = EXERCISES): Exercise[] =>
  [...base, ...MORE_EXERCISES]
    .map(({ avoid: _, ...e }): Exercise => {
      const note = NOTES[e.id]
      return {
        ...e,
        cue: note?.cue ?? e.cue,
        equipment_tr: e.equipment === 'barbell' ? 'bar' : e.equipment_tr,
        mistakes: note?.mistakes,
        aka: [note?.aka, ...e.primary.map((m) => COMMON[m])].filter(Boolean).join(' '),
        media: [{ type: 'image', url: `thumbs/${e.id}-{body}.webp` }],
        focus: [],
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
