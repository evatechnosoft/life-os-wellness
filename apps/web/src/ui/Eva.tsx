import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'

import { api } from '../lib/api'
import { acceptDraft, ask, chatLog, chosenModel, MODEL_KEY } from '../lib/chat'
import type { ChatMessage } from '../lib/db'
import { isNative } from '../lib/health'
import { capturePhoto } from '../lib/meals'
import { hasServer } from '../lib/store'
import { draftLines, listenOnce, stopListening, voiceAvailable, type NoteDraft } from '../lib/voice'
import { toLocalDate } from '../lib/date'
import { Avatar } from './Avatar'
import { Coach } from './Coach'

/**
 * Eva ile konusma. Tek yol: hem Bugun ekranindaki kisa hali (compact) hem Eva
 * sekmesi ayni gecmisi, ayni ucu ve ayni onay kapisini kullanir. Ikisi ayri
 * istemciyken Bugun'dekinin gecmisi yoktu ve kaydettigi sey Notlar'a dusmuyordu.
 */
export function Eva({ compact = false }: { compact?: boolean }) {
  const today = toLocalDate()
  const all = useLiveQuery(chatLog, []) ?? []
  const messages = compact ? all.slice(-4) : all
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [canSpeak, setCanSpeak] = useState(false)
  const [models, setModels] = useState<string[]>([])
  const [model, setModel] = useState(chosenModel)
  const bottom = useRef<HTMLDivElement>(null)
  const talked = useRef(false)

  // Model secimi yalniz tam ekranda ve sunucu varken; tek alias varsa secici gorunmez.
  useEffect(() => {
    if (compact || !hasServer()) return
    api<{ models: string[] }>('/api/chat/models').then((r) => setModels(r.models)).catch(() => setModels([]))
  }, [compact])

  const pickModel = (value: string) => {
    setModel(value)
    try {
      if (value) localStorage.setItem(MODEL_KEY, value)
      else localStorage.removeItem(MODEL_KEY)
    } catch {
      // depolama kapali: secim bu oturum icin gecerli kalir
    }
  }

  useEffect(() => {
    void voiceAvailable().then(setCanSpeak).catch(() => setCanSpeak(false))
  }, [])

  useEffect(() => {
    // Bugun sayfasinda eski mesajlar yuklenince sayfa asagi kaymasin; yalniz yeni konusmada kayar.
    if (busy !== null) talked.current = true
    if (compact && !talked.current) return
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, busy])

  const send = async (text: string, via: 'text' | 'voice' | 'photo', image?: Blob) => {
    if (text.trim() === '' && !image) return
    setBusy('yanıt')
    try {
      await ask(text.trim(), { via, image })
    } finally {
      setBusy(null)
    }
  }

  const speak = async () => {
    setBusy('dinleme')
    try {
      const heard = await listenOnce()
      setBusy('yanıt')
      await ask(heard, { via: 'voice' })
    } catch {
      // izin verilmedi ya da bir sey duyulmadi; dugme bosta kalir
    } finally {
      setBusy(null)
    }
  }

  const photo = async () => {
    setBusy('foto')
    try {
      const blob = await capturePhoto()
      setBusy('yanıt')
      await ask('Bu ne kadar protein ve kalori?', { via: 'photo', image: blob })
    } catch {
      // vazgecildi
    } finally {
      setBusy(null)
    }
  }

  const submit = () => {
    const text = typed
    setTyped('')
    void send(text, 'text')
  }

  return (
    <div className={compact ? 'flex flex-col' : 'flex min-h-[70dvh] flex-col'}>
      {!compact && <Coach date={today} />}
      <div className={compact ? 'max-h-[42vh] space-y-4 overflow-y-auto pr-1' : 'flex-1 space-y-5'}>
        {all.length === 0 && (
          <div className={`flex items-center gap-4 ${compact ? '' : 'pt-6'}`}>
            <Avatar size={compact ? 28 : undefined} />
            <p className="text-sm leading-snug text-ink-dim">
              {compact
                ? 'Ne yaptığını yaz ya da söyle, ben günlüğe geçireyim.'
                : 'Sor, anlat ya da tabağının fotoğrafını göster. Son bir haftanın verisi elimde, cevaplar ona göre olur.'}
            </p>
          </div>
        )}

        {messages.map((m: ChatMessage) =>
          m.role === 'eva' ? (
            <div key={m.id} className="flex gap-3">
              <div className="pt-0.5">
                <Avatar size={28} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="whitespace-pre-wrap select-text text-sm leading-relaxed">{m.text}</p>

                {m.sources && m.sources.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {m.sources.map((s) => (
                      <li key={s.url} className="text-xs">
                        <a href={s.url} target="_blank" rel="noreferrer"
                          className="flex items-center gap-2 text-a1 underline-offset-2 hover:underline">
                          {/* Tarif aramasinda sunucu kaynak sayfanin kapak resmini getirir (og:image). */}
                          {s.image && (
                            <img src={s.image} alt="" loading="lazy" referrerPolicy="no-referrer"
                              className="size-14 shrink-0 rounded-field object-cover" />
                          )}
                          <span className="truncate">{s.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Onaydan once ne yazilacagi gorunur: kullanici kg/set/tekrari duzeltebilsin. */}
                {m.draft != null && !m.applied && (
                  <ul className="mt-2 space-y-0.5 text-xs text-ink-dim">
                    {draftLines(m.draft as NoteDraft).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                )}
                {m.draft != null && !m.applied && (
                  <button
                    type="button"
                    onClick={() => void acceptDraft(m)}
                    className="mt-2 min-h-11 rounded-field bg-a1/90 px-4 text-xs font-medium text-solid active:bg-a1"
                  >
                    Günlüğe kaydet
                  </button>
                )}
                {m.applied && m.applied.length > 0 && (
                  <p className="mt-2 text-xs text-a1">kaydedildi · {m.applied.join(' · ')}</p>
                )}
              </div>
            </div>
          ) : (
            <div key={m.id} className="pl-10 text-right">
              <p className="whitespace-pre-wrap select-text text-sm text-ink-dim">{m.text}</p>
              <span className="text-[10px] text-ink-faint">
                {m.at}
                {m.via === 'voice' ? ' · sesli' : m.via === 'photo' ? ' · fotoğraf' : ''}
              </span>
            </div>
          ),
        )}

        {busy && (
          <div className="flex items-center gap-3">
            <Avatar size={28} listening={busy === 'dinleme'} />
            <span className="text-xs text-ink-faint">
              {busy === 'dinleme' ? 'dinliyorum…' : busy === 'foto' ? 'kamera…' : 'düşünüyorum…'}
            </span>
          </div>
        )}
        <div ref={bottom} />
      </div>

      <div
        data-chat-box
        className={`mt-4 flex gap-2 rounded-pill border border-edge-soft bg-glass p-1.5 backdrop-blur ${
          compact ? '' : 'sticky bottom-20'
        }`}
      >
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={compact ? 'Bugün ne yaptın?' : 'Yaz…'}
          className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
        />
        {isNative() && (
          <button
            type="button"
            onClick={() => void photo()}
            disabled={busy !== null}
            aria-label="Fotoğraf"
            className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-glass-strong text-ink-dim disabled:opacity-50"
          >
            <Icon d="M4 8h3l1.5-2.5h7L17 8h3v11H4zM12 10a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
          </button>
        )}
        {canSpeak && (
          <button
            type="button"
            onClick={() => (busy === 'dinleme' ? void stopListening() : void speak())}
            disabled={busy !== null && busy !== 'dinleme'}
            aria-label={busy === 'dinleme' ? 'Dinlemeyi durdur' : 'Konuş'}
            className={`flex size-11 shrink-0 items-center justify-center rounded-pill text-solid disabled:opacity-50 ${busy === 'dinleme' ? 'bg-a3/90' : 'bg-a1/90'}`}
          >
            <Icon d={busy === 'dinleme' ? 'M7 7h10v10H7z' : 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21'} />
          </button>
        )}
        {typed.trim() !== '' && (
          <button type="button" onClick={submit} className="rounded-pill bg-a1/90 px-4 text-sm font-medium text-solid">
            Gönder
          </button>
        )}
      </div>
      {models.length > 1 && (
        <label className="mt-2 flex items-center gap-2 self-end text-xs text-ink-faint">
          Model
          <select value={model} onChange={(e) => pickModel(e.target.value)} className="rounded-pill bg-glass px-2 py-1 text-xs">
            <option value="">otomatik</option>
            {models.slice(1).map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
      )}
    </div>
  )
}

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  )
}
