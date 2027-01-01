import { initializeApp, type FirebaseApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { type AI, getAI, getGenerativeModel, GoogleAIBackend } from 'firebase/ai'

/**
 * Sunucu kapaliyken bulut yedegi: Firebase AI Logic (Gemini Developer API), App Check
 * (reCAPTCHA Enterprise) korumali. Zincir: sunucu → burasi → cihaz-ici model → kural motoru.
 *
 * Spark (ucretsiz) katman: Google veriyi urun gelistirmede kullanabilir. Dean saglik
 * verisiyle gondermeyi 27 Eyl 2026'da kabul etti; Blaze'e gecilirse bu not silinir.
 *
 * Asagidaki degerler gizli degil (istemci yapilandirmasi, her tarayiciya gider); yetki
 * App Check'te. Proje: evaitec-wellness (deancjx@gmail.com).
 */
const FIREBASE = {
  apiKey: 'AIzaSyAa696xxcTeg2jumZR0Zs0Qyr4MHEwHwsY',
  authDomain: 'evaitec-wellness.firebaseapp.com',
  projectId: 'evaitec-wellness',
  appId: '1:515567574867:web:6496b7019e3a7e8b260ba6',
}
const RECAPTCHA_SITE_KEY = '6LfkUdItAAAAAOflaE2kn-itI9CqeVJUex56P152'
/** Sunucudaki LiteLLM ile ayni model: iki yol ayni Eva gibi konussun. */
export const MODEL = 'gemini-2.5-flash'
const TIMEOUT_MS = 25_000

let ai: AI | null = null

export function cloud(): AI {
  if (ai) return ai
  const app: FirebaseApp = initializeApp(FIREBASE)
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true })
  ai = getAI(app, { backend: new GoogleAIBackend() })
  return ai
}

export const inTime = <T>(work: Promise<T>): Promise<T> =>
  Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('zaman asimi')), TIMEOUT_MS))])

/** Tek soruluk JSON yanit; ulasilamazsa ya da bozuksa null. */
export async function askJson(systemInstruction: string, prompt: string): Promise<unknown> {
  if (!navigator.onLine) return null
  try {
    const json = getGenerativeModel(cloud(), { model: MODEL, systemInstruction, generationConfig: { responseMimeType: 'application/json' } })
    return JSON.parse((await inTime(json.generateContent(prompt))).response.text()) as unknown
  } catch (error) {
    console.warn('askJson', error)
    return null
  }
}
