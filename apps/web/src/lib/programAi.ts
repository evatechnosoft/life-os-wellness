import { EXERCISES, find } from './exercises'
import { type Answers, buildWeek, merge } from './programBuild'

/** Modelin gorevi: istegi cevaplardaki degisiklige cevirmek. Programi kendisi yazmaz, `buildWeek` kurar. */
export const PROGRAM_SYSTEM = `Sen bir spor programı uygulamasında program düzenleyen yardımcısın. Türkçe, kısa, sıcak ve emojisiz yaz.
Kullanıcının isteğini aşağıdaki alanlarda değişikliğe çevir ve YALNIZ şu JSON'u döndür:
{"reply":"en çok iki cümle","change":{...}}
"change" içine yalnız değişen alanları koy, değişiklik yoksa {} bırak:
- goal: "cut" (kilo vermek) | "maintain" (formda kalmak) | "gain" (kas yapmak)
- level: "new" | "some" | "steady"
- weekdays: spor günlerinin tam listesi, 0 pazar … 6 cumartesi
- weeks: 4-8
- minutes: 30 | 45 | 60
- sore: korunacak bölgelerin tam listesi, "bel" | "diz" | "omuz"
- skip: programda istenmeyen hareketlerin tam listesi (kimlik); eskileri koru
- swap: {"çıkan kimlik":"giren kimlik"}; yalnız listedeki kimlikler, aynı kası çalıştıranlar
- more: -1 (daha az set) | 0 | 1 (daha çok set)
Kurallar: Listede olmayan hareket önerme. İstek bu alanlarla yapılamıyorsa bunu söyle ve change boş kalsın. Değişikliği yaptığını söyleme, önerdiğini söyle: kullanıcı onaylayacak.
Teşhis koyma, ilaç ya da takviye dozu verme. Göğüs ağrısı, nefes darlığı, bayılma, çarpıntı, uyuşma ya da yeni ve şiddetli ağrı geçerse değişiklik önerme; antrenmanı bırakıp hekime başvurmasını söyle.
Spor programı dışındaki konularda kısaca yalnız programla ilgilendiğini söyle.`

const GROUPS = (): string => EXERCISES.filter((e) => !e.avoid && e.category !== 'stretching')
  .map((e) => `${e.id}: ${e.name} (${e.primary_tr.join(', ')})`).join('\n')

const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

/** Buluta giden her sey burada: cevaplar, program ve istek. Kilo ve kayitlar gitmez. */
export function programPrompt(a: Answers, text: string): string {
  const week = buildWeek(a).map((d) => `${DAYS[d.weekday]} – ${d.label}: ${d.exercises!.map((e) => `${e.id} ${e.sets} set`).join(', ')}`).join('\n')
  return `Şu anki cevaplar: ${JSON.stringify(a)}\n\nProgram:\n${week}\n\nHareket listesi:\n${GROUPS()}\n\nKullanıcının isteği: ${text.slice(0, 500)}`
}

/** Yapay zekaya sorulmadan durdurulan belirtiler. */
export const RED_FLAG = 'Bu belirtilerde antrenmanı bırak ve bir hekime görün. Göğüs ağrısı, nefes darlığı ya da bayılma varsa 112’yi ara. Programı değiştirmedim.'
export const redFlag = (text: string): boolean =>
  /göğ[üu]?s\S*\s+(ağrı|sıkış|bask)|nefes (darl|alam)|nefesim (dar|kes)|bayıl|çarpıntı|uyuş(uyor|tu|ma|ukluk)/.test(text.toLocaleLowerCase('tr'))

/** Modelin yanitini okur; sinir disi her sey `merge`te dusurulur. Anlasilmayan yanit null. */
export function readAnswer(raw: unknown, now: Answers): { reply: string; next: Answers } | null {
  const { reply, change } = (raw ?? {}) as { reply?: unknown; change?: unknown }
  if (typeof reply !== 'string' || reply.trim() === '') return null
  const wanted = typeof change === 'object' && change !== null && !Array.isArray(change) ? change : {}
  return { reply: reply.trim(), next: merge(now, wanted) }
}

/** Buton ve kural yolu: internet ya da yapay zeka olmadan da calisir. */
export const QUICK: { label: string; change: (a: Answers) => Partial<Answers> }[] = [
  { label: 'Daha kısa', change: (a) => ({ minutes: a.minutes - 15 }) },
  { label: 'Daha uzun', change: (a) => ({ minutes: a.minutes + 15 }) },
  { label: 'Daha hafif', change: (a) => ({ more: a.more - 1 }) },
  { label: 'Daha yoğun', change: (a) => ({ more: a.more + 1 }) },
  { label: 'Belimi koru', change: (a) => ({ sore: [...a.sore, 'bel'] }) },
  { label: 'Dizimi koru', change: (a) => ({ sore: [...a.sore, 'diz'] }) },
  { label: 'Omzumu koru', change: (a) => ({ sore: [...a.sore, 'omuz'] }) },
]

/** Listede gorunen hareketi degistirir; gorunen hareket zaten bir degisimin sonucuysa asil sirasina yazilir. */
const slotOf = (a: Answers, id: string): string => Object.entries(a.swap).find(([, to]) => to === id)?.[0] ?? id
export const swapMove = (a: Answers, from: string, to: string): Answers => merge(a, { swap: { [slotOf(a, from)]: to } })
export const dropMove = (a: Answers, id: string): Answers => merge(a, { skip: [...a.skip, slotOf(a, id), id] })
export const nameOf = (id: string): string => find(id)?.name ?? id
