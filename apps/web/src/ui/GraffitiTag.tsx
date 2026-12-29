/** Sprey bulutu, sicratma ve akan boya. Sabit noktalar: her cizimde ayni duvar. */
const SPLAT: [x: number, y: number, r: number, color: 1 | 2 | 3][] = [
  [58, 66, 3.2, 2], [44, 84, 1.8, 2], [72, 52, 1.6, 2], [30, 60, 1.2, 2],
  [300, 92, 3.4, 3], [318, 74, 1.7, 3], [286, 70, 1.4, 3], [332, 104, 1.2, 3],
  [52, 292, 2.8, 3], [36, 276, 1.5, 3], [70, 310, 1.3, 3],
  [306, 282, 3, 1], [324, 300, 1.7, 1], [290, 306, 1.3, 1],
]
const DRIPS: [x: number, y: number, h: number, color: 1 | 2 | 3][] = [
  [106, 206, 46, 2], [128, 208, 26, 2], [232, 190, 54, 3], [252, 188, 30, 3],
]

/** Figurun arkasindaki duvar yazisi (yalniz graffiti temasinda gorunur, index.css). */
export function GraffitiTag({ word }: { word: string }) {
  const size = word.length > 3 ? 138 : 176
  const text = { x: 180, y: 206, textAnchor: 'middle', fontSize: size, fontFamily: 'Bangers' } as const
  return (
    <svg aria-hidden viewBox="0 0 360 400" preserveAspectRatio="xMidYMin slice" className="graffiti-tag">
      <defs>
        {([1, 2, 3] as const).map((n) => (
          <radialGradient key={n} id={`spray-${n}`}>
            <stop offset="0%" stopColor={`var(--color-a${n})`} stopOpacity="0.5" />
            <stop offset="55%" stopColor={`var(--color-a${n})`} stopOpacity="0.16" />
            <stop offset="100%" stopColor={`var(--color-a${n})`} stopOpacity="0" />
          </radialGradient>
        ))}
        <linearGradient id="tag-fill" x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0%" stopColor="var(--color-a2)" />
          <stop offset="50%" stopColor="var(--color-a1)" />
          <stop offset="100%" stopColor="var(--color-a3)" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="120" r="130" fill="url(#spray-2)" />
      <circle cx="300" cy="140" r="130" fill="url(#spray-3)" />
      <circle cx="190" cy="290" r="150" fill="url(#spray-1)" opacity="0.6" />
      <g transform="rotate(-7 180 200)" opacity="0.6">
        {DRIPS.map(([x, y, h, c]) => (
          <rect key={x} x={x} y={y - 20} width="5" height={h} rx="2.5" fill={`var(--color-a${c})`} />
        ))}
        <text {...text} fill="url(#tag-fill)" stroke="#0a0a0a" strokeWidth="9" paintOrder="stroke" strokeLinejoin="round">{word}</text>
      </g>
      {SPLAT.map(([x, y, r, c]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={`var(--color-a${c})`} opacity="0.8" />
      ))}
    </svg>
  )
}
