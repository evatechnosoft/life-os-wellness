import Dexie, { type EntityTable } from 'dexie'

import { STORE } from './edition'

export interface DailyLog {
  date: string
  weight_kg?: number | null
  protein_g?: number | null
  steps?: number | null
  bp_systolic?: number | null
  bp_diastolic?: number | null
  notes?: string | null
  /** S1: "bugun abarttim" isareti - kullanicinin tek dokunusu, tahmin degil. */
  overate?: boolean | null
  /** S4: sebze/baklagil porsiyonu, hedef 5. Lif grami sayilmaz. */
  veg_servings?: number | null
  /** S4: haftada bir olculen bel cevresi - kilo disi ilerleme gostergesi. */
  waist_cm?: number | null
  updated_at: string
}

export type WorkoutType = 'resistance' | 'cardio' | 'walk' | 'rest'

export interface Workout {
  id: string
  date: string
  type: WorkoutType
  duration_min?: number | null
  sets_total?: number | null
  muscle_groups: string[]
  notes?: string | null
  /** Saat bir seans gordu ama ne oldugunu bilmiyor; kullanici onaylayana kadar true. */
  needs_review?: boolean
  /** Kaldirilan agirlik (kg) - kullanici girer, saat bilmez. */
  weight_kg?: number | null
  /** Seansta yapilan toplam tekrar - ilerleme onerisi bunsuz tahmin uretemez. */
  reps_total?: number | null
  /** Hareket bazli setler (db/008 exercise_set). GET /api/workouts seansla birlikte dondurur. */
  sets?: ExerciseSet[]
}

export interface ExerciseSet {
  id: string
  exercise_id: string
  set_no: number
  weight_kg: number | null
  reps: number | null
  done_at: string | null
}

export interface Retro {
  date: string
  went_well?: string | null
  resistance?: string | null
  experiment?: string | null
  updated_at: string
}

/** Pending writes for the server. Drained by the Sprint 2 sync loop; entries survive a reload. */
export interface OutboxEntry {
  id?: number
  method: 'PUT' | 'POST' | 'DELETE'
  path: string
  body?: unknown
  queued_at: string
}

/**
 * Yerel anahtar sunucunun tekilligiyle ayni: (gun, kaynak, metrik). Eskiden `date:metric`
 * idi; OKOK ve Samsung ayni gune yag yazinca biri digerini eziyordu (PLAN-DUZELTME D3).
 */
export const wearableId = (date: string, source: string, metric: string): string => `${date}:${source}:${metric}`

/** One aggregated value per day+metric, read from the watch via Health Connect. */
export interface WearableRecord {
  /** `wearableId(date, source, metric)` - sunucudaki (date, source, metric) tekilligiyle ayni. */
  id: string
  date: string
  metric: string
  value: number
  source: string
  synced_at: string
}

/**
 * Gun ici tek olcum (db/009). daily_log gunde tek deger tutuyor; burasi her
 * olcumu saatiyle sakliyor, gunun degeri lib/measurements.ts'te hesaplaniyor.
 */
export interface Measurement {
  id: string
  date: string
  /** Yerel saat HH:MM - sabah/gun ici ayrimi buna bakiyor. */
  time: string
  bp_systolic: number | null
  bp_diastolic: number | null
  pulse: number | null
  weight_kg: number | null
  note: string | null
}

/** One logged meal. The photo stays on the device; only the numbers ever sync. */
export interface Meal {
  id: string
  date: string
  /** Local time HH:MM, for ordering within the day. */
  time: string
  protein_g: number | null
  kcal: number | null
  note: string | null
  photo?: Blob
  /** Set when the numbers came from a photo estimate the user accepted. */
  estimated: boolean
  /** S3 aclik skoru 1-10, opsiyonel: bos birakmak serbest, 60 sn kurali. */
  hunger?: number | null
  /** Sayinin kaynagi (S6 hibrit): elle, fotograf, barkod, USDA, TurKomp. */
  source?: MealSource | null
  /** OFF barkodu - ayni urun ikinci kez okununca ayni degerler gelsin. */
  barcode?: string | null
}

export type MealSource = 'manual' | 'photo' | 'barcode' | 'usda' | 'turkomp'

/** Every note you typed or spoke, kept as a plain log - not a chat transcript on screen. */
export interface NoteEntry {
  id: string
  date: string
  /** Local HH:MM. */
  at: string
  via: 'text' | 'voice'
  text: string
  /** One-line summary the model gave back, when a server was configured. */
  summary?: string
  /** What was actually written to the day, in plain Turkish. */
  applied: string[]
}

/** One turn of the conversation. Voice, typed and photo turns all land here. */
export interface ChatMessage {
  id: string
  date: string
  at: string
  role: 'user' | 'eva'
  text: string
  via: 'text' | 'voice' | 'photo'
  sources?: { title: string; url: string; image?: string }[]
  /** A proposed entry the user can still accept. */
  draft?: unknown
  /** Set once accepted: what was written, in plain Turkish. */
  applied?: string[]
}

/** Egzersiz karesi. Anahtar URL: ayni kare iki hareketde kullanilsa da bir kez iner. */
export interface ExerciseMedia {
  url: string
  blob: Blob
  cached_at: string
}

export interface Settings {
  key: string
  value: unknown
}

// IndexedDB is the source of truth while offline: every write lands here first.
export const db = new Dexie(STORE ? 'wellness-store' : 'wellness') as Dexie & {
  daily_log: EntityTable<DailyLog, 'date'>
  workout: EntityTable<Workout, 'id'>
  retro: EntityTable<Retro, 'date'>
  outbox: EntityTable<OutboxEntry, 'id'>
  settings: EntityTable<Settings, 'key'>
  wearable: EntityTable<WearableRecord, 'id'>
  meal: EntityTable<Meal, 'id'>
  measurement: EntityTable<Measurement, 'id'>
  note_log: EntityTable<NoteEntry, 'id'>
  chat: EntityTable<ChatMessage, 'id'>
  exercise_media: EntityTable<ExerciseMedia, 'url'>
}

db.version(1).stores({
  daily_log: 'date',
  workout: 'id, date',
  retro: 'date',
  outbox: '++id, queued_at',
  settings: 'key',
})

// Watch data lives apart from the manual daily_log on purpose (SPEC 3).
db.version(2).stores({
  wearable: 'id, date, metric',
})

db.version(3).stores({
  meal: 'id, date',
})

db.version(4).stores({
  note_log: 'id, date, at',
})

db.version(5).stores({
  chat: 'id, date',
})

// Ogun artik sunucuya da gidiyor (db/005): indeks degismedi, yalniz alanlar eklendi.
// Dexie sema disi alanlari zaten tasir; surum yine de artiyor ki eski kurulumda
// upgrade zinciri kirilmadan ilerlesin.
db.version(6).stores({
  meal: 'id, date',
})

// Egzersiz gorselleri: uzak URL'den bir kez inip burada kalir (PLAN-COACH S2).
// Katalogun kendisi derlemeye gomulu, yalniz kareler agdan geliyor.
db.version(7).stores({
  exercise_media: 'url',
})

// Gun ici coklu olcum (db/009): tansiyon gunde bir kez degil, sabah iki kez
// olculuyor ve ikisi de saklaniyor.
db.version(8).stores({
  measurement: 'id, date',
})

// Wearable anahtari kaynak icerir: eski satirlar yeni id ile yeniden yazilir.
db.version(9).stores({
  wearable: 'id, date, metric',
}).upgrade(async (tx) => {
  const table = tx.table<WearableRecord, string>('wearable')
  const rows = await table.toArray()
  await table.clear()
  await table.bulkPut(rows.map((r) => ({ ...r, id: wearableId(r.date, r.source, r.metric) })))
})
