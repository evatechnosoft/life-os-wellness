/** Sprey bulutu, sicratma ve akan boya. Sabit noktalar: her cizimde ayni duvar. */
const SPLAT: [x: number, y: number, r: number, color: 1 | 2 | 3][] = [
  [58, 66, 3.2, 2], [44, 84, 1.8, 2], [72, 52, 1.6, 2], [30, 60, 1.2, 2],
  [300, 92, 3.4, 3], [318, 74, 1.7, 3], [286, 70, 1.4, 3], [332, 104, 1.2, 3],
  [52, 292, 2.8, 3], [36, 276, 1.5, 3], [70, 310, 1.3, 3],
  [306, 282, 3, 1], [324, 300, 1.7, 1], [290, 306, 1.3, 1],
]
/** Ilk ve son harfin tabanindan akan boya: harfe gore yatay yer, uzunluk. */
const DRIPS: [dx: number, h: number][] = [[-14, 46], [8, 32]]

/** Harf basina: yatay yer, taban cizgisi, egim, boy. Ortadakiler yuksek ve buyuk, govdenin iki yanindan gorunsun. */
const LAYOUT: Record<3 | 4, [x: number, y: number, tilt: number, size: number][]> = {
  3: [[88, 304, -16, 168], [184, 262, -8, 206], [288, 236, -14, 176]],
  4: [[68, 308, -16, 134], [130, 270, -8, 168], [234, 262, -16, 154], [302, 212, -8, 122]],
}

/** Figurun arkasindaki capraz duvar yazisi: gunun isi (yalniz graffiti temasinda gorunur, index.css). */
export function GraffitiTag({ word }: { word: string }) {
  const layout = LAYOUT[word.length === 4 ? 4 : 3]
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
        <linearGradient id="tag-fill" gradientUnits="userSpaceOnUse" x1="20" y1="120" x2="340" y2="220">
          <stop offset="0%" stopColor="var(--color-a2)" />
          <stop offset="50%" stopColor="var(--color-a1)" />
          <stop offset="100%" stopColor="var(--color-a3)" />
        </linearGradient>
      </defs>
      <circle cx="70" cy="120" r="130" fill="url(#spray-2)" />
      <circle cx="300" cy="140" r="130" fill="url(#spray-3)" />
      <circle cx="190" cy="290" r="150" fill="url(#spray-1)" opacity="0.6" />
      <g opacity="0.75">
        {[...word].map((letter, i) => {
          const [x, y, tilt, size] = layout[i]!
          return (
            <g key={i}>
              {(i === 0 || i === layout.length - 1) && DRIPS.map(([dx, h]) => (
                <rect key={dx} x={x + dx} y={y - 14} width="5" height={h} rx="2.5" fill={`var(--color-a${i === 0 ? 2 : 3})`} />
              ))}
              <text x={x} y={y} transform={`rotate(${tilt} ${x} ${y})`} textAnchor="middle" fontSize={size} fontFamily="Bangers"
                fill="url(#tag-fill)" stroke="#0a0a0a" strokeWidth="9" paintOrder="stroke" strokeLinejoin="round">
                {letter}
              </text>
            </g>
          )
        })}
      </g>
      {SPLAT.map(([x, y, r, c]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={`var(--color-a${c})`} opacity="0.8" />
      ))}
    </svg>
  )
}
