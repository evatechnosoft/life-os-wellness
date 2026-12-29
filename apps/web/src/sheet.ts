import { Color } from 'three'
import catalog from './data/exercises.json'
import { loadModel } from './lib/figure/model'
import { DEFAULT_GLOW, MOVES } from './lib/figure/moves'
import { Stage } from './lib/figure/stage'
const q = new URLSearchParams(location.search)
const ids = (q.get('ids') ?? Object.keys(MOVES).join(',')).split(',')
const ts = (q.get('t') ?? '0,0.5,1').split(',').map(Number)
const [w, h] = (q.get('s') ?? '300x260').split('x').map(Number) as [number, number]
const turns = (q.get('turn') ?? '0').split(',').map(Number)
const model = await loadModel()
document.body.style.cssText += `;display:grid;grid-template-columns:repeat(${ts.length * turns.length * Number(q.get('per') ?? 1)},${w}px)`
for (const id of ids) {
  const move = MOVES[id]!
  const ex = (catalog as any).exercises.find((e: any) => e.id === id)
  const canvas = document.createElement('canvas')
  const stage = new Stage(canvas, model, move)
  for (const turn of turns) for (const t of ts) {
    for (const [role, list] of [['load', ex.load], ['assist', ex.secondary], ['work', ex.primary]] as const)
      for (const m of list) {
        const [a, b] = move.glow?.[m] ?? DEFAULT_GLOW[role]
        stage.figure.tint(m, new Color({ work: '#ff2d3f', assist: '#ff8a00', load: '#b45cff' }[role]), a + (b - a) * t)
      }
    stage.render(t, false, turn, 1, w, h)
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height
    c.getContext('2d')!.drawImage(canvas, 0, 0)
    c.style.cssText = `width:${w}px;height:${h}px;outline:1px solid #222`; c.title = id
    document.body.append(c)
  }
  stage.dispose()
}
document.title = 'ready'
