import { type Frame, FRAMES, readCores, readIds } from './muscleFrame'

/** `body-07.webp` ve `id-07.webp`: ayni acinin govdesi ve kas numaralari. */
const URLS = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/muscles/*.webp', { eager: true, query: '?url', import: 'default' })).map(
    ([path, url]) => [path.split('/').at(-1)!.replace('.webp', ''), url],
  ),
)
const url = (kind: 'body' | 'id', frame: number): string => URLS[`${kind}-${String(frame).padStart(2, '0')}`]!

export type FigureFrame = Frame

/** Cozulmus bir aci ~2 MB; tam tur bellekte durmasin. */
const KEEP = 14
const cache = new Map<number, Promise<FigureFrame>>()

async function load(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

async function decode(frame: number): Promise<FigureFrame> {
  const [image, idImage] = await Promise.all([load(url('body', frame)), load(url('id', frame))])
  const { naturalWidth: width, naturalHeight: height } = image
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(idImage, 0, 0)
  const ids = readIds(ctx.getImageData(0, 0, width, height).data)
  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(image, 0, 0)
  return { width, height, ids, cores: readCores(ids, width), body: ctx.getImageData(0, 0, width, height).data }
}

export function figureFrame(frame: number): Promise<FigureFrame> {
  const hit = cache.get(frame) ?? decode(frame)
  cache.delete(frame)
  cache.set(frame, hit)
  // Yuklenemeyen aci bellekte kalmasin, sonraki istekte yeniden denensin.
  hit.catch(() => cache.delete(frame))
  if (cache.size > KEEP) cache.delete(cache.keys().next().value!)
  return hit
}

/** Cevirmeden once butun acilar inmis olsun; cozme isi gorununce yapilir. */
export function prefetchFigure(): void {
  for (let i = 0; i < FRAMES; i++) for (const kind of ['body', 'id'] as const) new Image().src = url(kind, i)
}
