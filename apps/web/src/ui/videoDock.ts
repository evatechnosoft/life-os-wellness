import '../vendor/evaVideo.js'

import type { Exercise } from '../lib/exercises'
import { t } from '../lib/i18n'

/** Eva'nin video modulunun buradan kullanilan yuzu (vendor/evaVideo.js). */
interface Player {
  dispose(): void
}
interface EvaVideoApi {
  STRINGS: Record<string, string>
  youtubeFrame(id: string, title: string, params: Record<string, string | number>): HTMLIFrameElement | null
  youtubePlayer(frame: HTMLIFrameElement): Player
  makeDock(el: HTMLElement, opts: { onClose: () => void }): { mount(player: Player, caption: string): void; readonly player: Player | null }
}
const { STRINGS, youtubeFrame, youtubePlayer, makeDock } = (globalThis as unknown as { EvaVideo: EvaVideoApi }).EvaVideo

let host: HTMLElement | null = null
let dock: ReturnType<EvaVideoApi['makeDock']> | null = null
let playing: string | null = null

export const isPlaying = (id: string): boolean => playing === id

/** Sessiz ve donen video. `playlist` ayni kimlikle: YouTube tek videoyu ancak boyle donduruyor. */
export const videoFrame = (ex: Exercise): HTMLIFrameElement | null =>
  ex.video ? youtubeFrame(ex.video, ex.name, { autoplay: 1, mute: 1, loop: 1, playlist: ex.video, playsinline: 1, rel: 0 }) : null

/** Hareketi kosedeki kucuk pencerede sessiz ve donguyle oynatir; pencere suruklenir, buyutulur. */
export function playExercise(ex: Exercise | null): void {
  const frame = ex && videoFrame(ex)
  if (!frame) return
  if (host === null || dock === null) {
    for (const [name, text] of Object.entries(STRINGS)) STRINGS[name] = t(text)
    host = document.body.appendChild(document.createElement('div'))
    dock = makeDock(host, {
      onClose: () => {
        playing = null
      },
    })
  }
  dock.player?.dispose()
  dock.mount(youtubePlayer(frame), ex.name)
  // Eva'da cubuk tutamaca dokununca acilir; burada kapat dugmesi hep gorunsun.
  host.classList.add('tools')
  playing = ex.id
}
