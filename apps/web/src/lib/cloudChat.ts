import { getGenerativeModel, type GenerativeModel, type Part } from 'firebase/ai'

import { SYSTEM, splitReply } from '../../../api/src/persona'
import { cloud, inTime, MODEL } from './cloudAi'
import type { NoteDraft } from './voice'

export const CLOUD_NOTE = 'Sunucu kapalı, bulut yedeği yanıtlıyor.'

let model: GenerativeModel | null = null

function cloudModel(): GenerativeModel {
  if (model) return model
  model = getGenerativeModel(cloud(), {
    model: MODEL,
    systemInstruction: SYSTEM,
  })
  return model
}

export type CloudTurn = { role: 'user' | 'assistant'; content: string }

/**
 * Buluttan yanit; ag yoksa, kota/App Check reddinde ya da zaman asiminda null -
 * cagiran cihaz-ici zincire duser. `<kayit>` ayristirmasi sunucuyla ayni fonksiyon.
 */
export async function askCloud(
  context: string,
  turns: CloudTurn[],
  image?: { mimeType: string; data: string },
): Promise<{ text: string; draft: NoteDraft | null } | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null
  const last = turns.at(-1)
  if (!last || last.role !== 'user') return null
  try {
    const chat = cloudModel().startChat({
      history: [
        { role: 'user', parts: [{ text: `Kullanıcının son günleri:\n${context}` }] },
        { role: 'model', parts: [{ text: 'Tamam, bu veriye dayanarak cevap vereceğim.' }] },
        ...turns.slice(0, -1).map((t) => ({
          role: t.role === 'user' ? ('user' as const) : ('model' as const),
          parts: [{ text: t.content }],
        })),
      ],
    })
    const parts: Part[] = [{ text: last.content }]
    if (image) parts.push({ inlineData: image })
    const result = await inTime(chat.sendMessage(parts))
    const parsed = splitReply(result.response.text())
    return { text: parsed.text, draft: parsed.draft as NoteDraft | null }
  } catch (error) {
    console.warn('askCloud', error)
    return null
  }
}
