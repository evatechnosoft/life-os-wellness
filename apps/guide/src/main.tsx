import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { applyColors } from '../../web/src/lib/muscleColors'
import { applyTheme } from '../../web/src/lib/theme'
import { Guide } from './Guide'
import './guide.css'

applyTheme()
applyColors()

createRoot(document.getElementById('root')!).render(<StrictMode><Guide /></StrictMode>)
