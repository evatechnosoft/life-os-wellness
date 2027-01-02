import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { applyCatalog } from '../../web/src/lib/exercises'
import { guideCatalog } from '../../web/src/lib/guideCatalog'
import { applyColors } from '../../web/src/lib/muscleColors'
import { applyTheme } from '../../web/src/lib/theme'
import { Guide } from './Guide'
import './guide.css'

applyTheme()
applyCatalog({ exercises: guideCatalog() })
applyColors()

createRoot(document.getElementById('root')!).render(<StrictMode><Guide /></StrictMode>)
