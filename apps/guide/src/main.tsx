import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { applyCatalog } from '../../web/src/lib/exercises'
import { guideCatalog } from '../../web/src/lib/guideCatalog'
import { type Locale, setLocale, t } from '../../web/src/lib/i18n'
import { currentLang, LANGS } from '../../web/src/lib/langs'
import { applyColors } from '../../web/src/lib/muscleColors'
import { applyTheme } from '../../web/src/lib/theme'
import { Guide } from './Guide'
import './guide.css'

applyTheme()
applyColors()

function start(locale: Locale | null): void {
  setLocale(locale)
  document.documentElement.lang = locale?.code ?? 'tr'
  document.title = t('Evaitec Fit: Hareket Kılavuzu')
  applyCatalog({ exercises: guideCatalog(undefined, locale) })
  createRoot(document.getElementById('root')!).render(<StrictMode><Guide /></StrictMode>)
}

// Sozluk inmezse kilavuz Turkce acilir.
void LANGS[currentLang()]!.load().catch(() => null).then(start)
