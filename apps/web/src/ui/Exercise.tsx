import { lazy, type ReactNode, Suspense, useEffect, useState } from 'react'

import { db } from '../lib/db'
import { alternatives, type Exercise as Ex, regionsFor, type Regions, roleOf, type Spot } from '../lib/exercises'
import { BACK } from '../lib/muscleFrame'
import { exerciseHeat } from '../lib/muscleHeat'
import { MuscleKey, SpinFigure } from './MuscleFigure'
import { VideoIcon, VideoPanel } from './VideoPanel'
import { playExercise } from './videoDock'

// 3D kitapligi yalniz hareket sayfasinda iner; inmezse fotograf kalir.
const MovingFigure = lazy(() => import('./MovingFigure').catch(() => ({ default: ({ fallback }: { fallback: ReactNode }) => fallback })))

/**
 * Gecis ve bekleme. Uzun gecis + kisa bekleme, iki karede bile akici okunuyor;
 * kaynak veri setinde hareket basina iki kare var (873/876), fazlasi gelirse
 * `media` dizisi uzar ve burasi degismeden calisir.
 */
const FADE_MS = 1400
const HOLD_MS = 2200

/**
 * Uzak kareleri bir kez indirip IndexedDB'ye yazar, sonra hep oradan okur.
 * Tek efekt, dizi halinde: hareket degisince kare sayisi da degisebiliyor,
 * kare basina ayri hook cagirmak React'in kural ihlali olurdu.
 * Inmeyen kare null kalir - cagiran aciklama metnine duser.
 */
function useCachedImages(urls: string[]): (string | null)[] {
  const key = urls.join('|')
  const [srcs, setSrcs] = useState<(string | null)[]>(() => urls.map(() => null))

  useEffect(() => {
    const list = key === '' ? [] : key.split('|')
    const objectUrls: string[] = []
    let alive = true
    setSrcs(list.map(() => null))

    const one = async (url: string, i: number): Promise<void> => {
      const hit = await db.exercise_media.get(url).catch(() => undefined)
      let blob = hit?.blob
      if (blob === undefined) {
        const res = await fetch(url).catch(() => null)
        if (res === null || !res.ok) return
        blob = await res.blob()
        // Yazma basarisiz olsa da (kota dolu) gorsel gosterilir, sadece kalici olmaz.
        await db.exercise_media.put({ url, blob, cached_at: new Date().toISOString() }).catch(() => {})
      }
      if (!alive) return
      const objectUrl = URL.createObjectURL(blob)
      objectUrls.push(objectUrl)
      setSrcs((prev) => prev.map((v, j) => (j === i ? objectUrl : v)))
    }

    void Promise.all(list.map(one))
    return () => {
      alive = false
      for (const u of objectUrls) URL.revokeObjectURL(u)
    }
  }, [key])

  return srcs
}

const REGION_LABEL: Record<string, string> = {
  gogus: 'göğüs',
  sirt: 'sırt',
  bel: 'bel',
  omuz: 'omuz',
  kol: 'kol',
  onkol: 'önkol',
  karin: 'karın',
  onBacak: 'ön bacak',
  arkaBacak: 'arka bacak',
  kalca: 'kalça',
  baldir: 'baldır',
  boyun: 'boyun',
}

/** Arkadan gorunen kaslar: figur o yuzle acilir. */
const BEHIND = new Set(['lats', 'middle back', 'lower back', 'traps', 'triceps', 'glutes', 'hamstrings', 'calves'])

const TINT: Record<'work' | 'assist' | 'load', string> = {
  work: 'var(--color-muscle-work)',
  assist: 'var(--color-muscle-assist)',
  load: 'var(--color-muscle-load)',
}

/**
 * Vurgu dogrudan fotografin uzerine dusuyor: vucut zaten karede, ikinci bir
 * figur cizmek yerine calisan yeri boyamak daha dogru okunuyor.
 * `far` olan bolge (onden cekilmis karede bel gibi) govdenin arkasinda kaliyor,
 * yari opaklikla ciziliyor - orada oldugu bilinsin ama one cikmasin.
 */
function Tint({ spots, regions }: { spots: Spot[]; regions: Regions }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 mix-blend-screen">
      {spots.map((s) => {
        const role = roleOf(s.region, regions)
        if (role === null) return null
        return (
          <span
            key={`${s.region}-${s.x}-${s.y}`}
            className="absolute rounded-full"
            style={{
              left: `${s.x - s.r}%`,
              top: `${s.y - s.r}%`,
              width: `${s.r * 2}%`,
              height: `${s.r * 2}%`,
              background: `radial-gradient(circle, ${TINT[role]} 0%, transparent 72%)`,
              opacity: s.far === true ? 0.3 : 0.62,
            }}
          />
        )
      })}
    </div>
  )
}

/**
 * Kare adi. Iki karede "basla/bitir" dogru; uc ve fazlasinda ortadakiler ara
 * pozisyondur, numarayla anilir - "orta" demek dorduncu karede yalan olurdu.
 */
function frameLabel(index: number, total: number): string {
  if (index === 0) return 'Başlangıç'
  if (index === total - 1) return 'Bitiş'
  return `Ara ${index}`
}

function Frames({ ex, regions, onVideo }: { ex: Ex; regions: Regions; onVideo?: () => void }) {
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const urls = ex.media.map((m) => m.url)
  const srcs = useCachedImages(urls)
  const total = urls.length

  useEffect(() => {
    if (!playing || total < 2) return
    // Ileri-geri: hareket basa sarmiyor, geldigi yoldan donuyor. Dort karede
    // 0-1-2-3-2-1 seklinde akiyor, bu yuzden dizi uzunlugu degil 2*(n-1) periyot.
    const period = 2 * (total - 1)
    let step = 0
    const id = window.setInterval(() => {
      step = (step + 1) % period
      setAt(step < total ? step : period - step)
    }, HOLD_MS)
    return () => window.clearInterval(id)
  }, [playing, total])

  const video = onVideo && (
    <button type="button" onClick={onVideo} aria-label="Videoyu aç" className="grid size-11 place-items-center rounded-field bg-glass-strong"><VideoIcon /></button>
  )
  // Kare inmediyse resim yerine bosluk degil, aciklama gosterilir (offline-first).
  if (srcs[0] === null || srcs[0] === undefined) {
    return (
      <div className="flex items-center gap-2 rounded-field bg-glass-inset p-3 text-xs text-ink-faint">
        <p className="flex-1">Görsel henüz inmedi. Ağ gelince bir kez iner, sonra çevrimdışı da açılır.</p>
        {video}
      </div>
    )
  }

  const shown = srcs[at] ?? srcs[0]

  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-field border border-edge-soft bg-bg-deep">
        {srcs.map((src, i) =>
          src === null ? null : (
            <img
              key={urls[i]}
              src={src}
              alt={`${ex.name} — ${frameLabel(i, total)}`}
              className="absolute inset-0 size-full object-cover transition-opacity ease-in-out"
              style={{ opacity: src === shown ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
            />
          ),
        )}
        {ex.focus[at] !== undefined && <Tint spots={ex.focus[at]!} regions={regions} />}
        <span className="absolute bottom-2 left-2 rounded-pill border border-edge bg-bg-deep/70 px-2.5 py-1 text-[10px] uppercase tracking-wider backdrop-blur">
          {frameLabel(at, total)}
          {total > 2 && <span className="ml-1 text-ink-faint">{at + 1}/{total}</span>}
        </span>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => setPlaying((v) => !v)}
          aria-pressed={playing}
          className="min-h-11 rounded-field bg-glass-strong px-4 text-sm"
        >
          {playing ? 'Duraklat' : 'Oynat'}
        </button>
        <button
          type="button"
          onClick={() => setAt((v) => (v + 1) % total)}
          className="min-h-11 rounded-field bg-glass-strong px-4 text-sm"
        >
          Kareyi değiştir
        </button>
        {video}
      </div>
    </div>
  )
}

/**
 * Tek hareketin karti: iki kare gecisli gorsel, renk kodlu vucut haritasi,
 * talimat ve yuk uyarisi. Renk tek basina bilgi tasimaz - her bolgenin
 * yazili karsiligi da basilir (PLAN-COACH S2).
 */
export function Exercise({ ex, onPick }: { ex: Ex; onPick?: (id: string) => void }) {
  const regions = regionsFor(ex)
  const heat = exerciseHeat(ex)
  const alts = alternatives(ex.id, { equipment: ['machine', 'dumbbell', 'cable', 'body only'] }).slice(0, 4)

  /** Videosu acik hareket: baska harekete gecince kendiliginden kapanir. */
  const [watching, setWatching] = useState<string | null>(null)
  const onVideo = ex.video ? () => setWatching(ex.id) : undefined

  return (
    <article className="mt-3">
      <h2 className="mb-2 text-center text-lg font-semibold tracking-tight">{ex.name}</h2>
      <div className="glass-card p-3">
        <div className="flex flex-col gap-3">
          {watching === ex.id ? (
            <VideoPanel key={ex.id} ex={ex} onClose={() => setWatching(null)} onSmall={() => { setWatching(null); playExercise(ex) }} />
          ) : (
            <Suspense fallback={<div className="aspect-square" />}>
              <MovingFigure key={ex.id} ex={ex} onVideo={onVideo} fallback={<Frames ex={ex} regions={regions} onVideo={onVideo} />} />
            </Suspense>
          )}
          <div className="figure-stage -mx-3 grid grid-cols-[1fr_auto_1fr] items-start gap-2 px-3">
            <div className="space-y-2 pt-6">
              <MuscleKey tone="work" label="Çalışan" names={ex.primary_tr} />
              <MuscleKey tone="load" label="Yük binen" names={regions.load.map((r) => REGION_LABEL[r] ?? r)} />
            </div>
            <SpinFigure key={ex.id} heat={heat} start={BEHIND.has(ex.primary[0]!) ? BACK : 0} label="Çalışan kaslar" className="h-72" />
            <div className="pt-6">
              <MuscleKey tone="assist" label="Etkilenen" names={ex.secondary_tr} />
            </div>
          </div>
        </div>

        <ol className="mt-4 flex list-decimal flex-col gap-2 pl-5 text-sm text-ink-dim marker:text-ink-faint">
          {ex.instructions.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>

        {ex.cue !== '' && (
          <p className="mt-4 border-l-2 border-load pl-3 text-sm text-ink-dim">
            <b className="font-semibold text-ink">Dikkat:</b> {ex.cue}
          </p>
        )}

        {alts.length > 0 && onPick !== undefined && (
          <div className="mt-4">
            <p className="mb-2 text-xs uppercase tracking-wide text-ink-faint">Makine doluysa</p>
            <div className="flex flex-wrap gap-1.5">
              {alts.map((alt) => (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => onPick(alt.id)}
                  className="rounded-pill bg-glass-strong px-3 py-1.5 text-xs text-ink-dim"
                >
                  {alt.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <p className="mt-4 text-xs text-ink-faint">{ex.name_en} · {ex.equipment_tr}</p>
      </div>
    </article>
  )
}
