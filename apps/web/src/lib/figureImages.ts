import { type Frame, readCores, readIds } from './muscleFrame'
import type { FigureBody } from './muscleLook'

/** `body-00.webp` ve `id-00.webp`: ayni acinin govdesi ve kas numaralari; kadin figurununki `body-woman-00.webp`. */
const URLS = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/muscles/*.webp', { eager: true, query: '?url', import: 'default' })).map(
    ([path, url]) => [path.split('/').at(-1)!.replace('.webp', ''), url],
  ),
)
const url = (kind: 'body' | 'id', body: FigureBody, frame: number): string => URLS[`${kind}-${body === 'woman' ? 'woman-' : ''}${String(frame).padStart(2, '0')}`]!

export type FigureFrame = Frame

const cache = new Map<string, Promise<FigureFrame>>()

async function load(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

async function decode(body: FigureBody, frame: number): Promise<FigureFrame> {
  const [image, idImage] = await Promise.all([load(url('body', body, frame)), load(url('id', body, frame))])
  const { naturalWidth: width, naturalHeight: height } = image
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(idImage, 0, 0)
  const ids = readIds(ctx.getImageData(0, 0, width, height).data)
  ctx.clearRect(0, 0, width, height)
  ctx.drawImage(image, 0, 0)
  return { width, height, ids, cores: readCores(ids, width), body: ctx.getImageData(0, 0, width, height).data }
}

export function figureFrame(body: FigureBody, frame: number): Promise<FigureFrame> {
  const key = `${body}-${frame}`
  const hit = cache.get(key) ?? decode(body, frame)
  cache.set(key, hit)
  // Yuklenemeyen goruntu bellekte kalmasin, sonraki istekte yeniden denensin.
  hit.catch(() => cache.delete(key))
  return hit
}
