import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { App } from './App'
import { STORE } from './lib/edition'
import { setToken } from './lib/api'
import { loadCatalog } from './lib/catalog'
import { applyColors } from './lib/muscleColors'
import { applyTheme } from './lib/theme'
import { restoreToken } from './lib/tokenFile'
import { StoreApp } from './ui/StoreApp'
import './index.css'

applyTheme()
applyColors()

// The launcher hands the phone a ?token=... link so the token never has to be typed in.
// It is dropped from the address bar right after it is stored.
const params = new URLSearchParams(location.search)
const tokenFromUrl = params.get('token')
if (!STORE && tokenFromUrl) setToken(tokenFromUrl)
// Eski elle sunucu adresi kaydi artik okunmuyor; telefonda kalmasin.
localStorage.removeItem('wellness.api_base')
if (tokenFromUrl) history.replaceState(null, '', location.pathname)

const root = document.getElementById('root')
if (!root) throw new Error('#root is missing from index.html')

// Katalog once yerine otursun: ekran acildiktan sonra degisirse listeler eski kalir.
// Basarisizlik acilisi durdurmaz - `loadCatalog` zaten gomulu kopyaya duser.
// Token da ilk istekten once: kaldir-kur sonrasi kalici dosyadan geri gelir.
void Promise.allSettled(STORE ? [] : [loadCatalog(), restoreToken()]).finally(() => {
  createRoot(root).render(
    <StrictMode>
      {STORE ? <StoreApp /> : <App />}
    </StrictMode>,
  )
})
