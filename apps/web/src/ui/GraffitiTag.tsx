/** Sprey bulutu, sicratma ve akan boya. Sabit noktalar: her cizimde ayni duvar. */
const SPLAT: [x: number, y: number, r: number, color: 1 | 2 | 3][] = [
  [58, 66, 3.2, 2], [44, 84, 1.8, 2], [72, 52, 1.6, 2], [30, 60, 1.2, 2],
  [300, 92, 3.4, 3], [318, 74, 1.7, 3], [286, 70, 1.4, 3], [332, 104, 1.2, 3],
  [52, 292, 2.8, 3], [36, 276, 1.5, 3], [70, 310, 1.3, 3],
  [306, 282, 3, 1], [324, 300, 1.7, 1], [290, 306, 1.3, 1],
]
/** Iki ust kosede birer kucuk yazi: kose, egim, boya (a2 -> a1 ve a1 -> a3). */
const SIDES = [
  { at: 'left-2', tilt: -13, from: 2, to: 1, drip: 2 },
  { at: 'right-2', tilt: 11, from: 1, to: 3, drip: 3 },
] as const
/** Harfler satirda ziplar: her harfin bir oncekine gore dikey farki. */
const BOUNCE = '0 -7 9 -6'
/** Akan boya: yazinin ortasina gore yatay yer, uzunluk. */
const DRIPS: [dx: number, h: number][] = [[-26, 26], [-15, 16], [24, 20]]

/** Figurun iki yaninda capraz duvar yazisi: gunun isi (yalniz graffiti temasinda gorunur, index.css). */
export function GraffitiTag({ word }: { word: string }) {
  return (
    <div aria-hidden className="graffiti-tag">
      <svg viewBox="0 0 360 400" preserveAspectRatio="xMidYMin slice" className="absolute inset-0 size-full overflow-visible">
        <defs>
          {([1, 2, 3] as const).map((n) => (
            <radialGradient key={n} id={`spray-${n}`}>
              <stop offset="0%" stopColor={`var(--color-a${n})`} stopOpacity="0.5" />
              <stop offset="55%" stopColor={`var(--color-a${n})`} stopOpacity="0.16" />
              <stop offset="100%" stopColor={`var(--color-a${n})`} stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        <circle cx="70" cy="120" r="130" fill="url(#spray-2)" />
        <circle cx="300" cy="140" r="130" fill="url(#spray-3)" />
        <circle cx="190" cy="290" r="150" fill="url(#spray-1)" opacity="0.6" />
        {SPLAT.map(([x, y, r, c]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={`var(--color-a${c})`} opacity="0.8" />
        ))}
      </svg>
      {SIDES.map(({ at, tilt, from, to, drip }) => (
        <svg key={at} viewBox="0 0 110 100" className={`absolute top-0 h-[92px] ${at}`}>
          <linearGradient id={`tag-${from}-${to}`} gradientUnits="userSpaceOnUse" x1="10" y1="40" x2="100" y2="70">
            <stop offset="0%" stopColor={`var(--color-a${from})`} />
            <stop offset="100%" stopColor={`var(--color-a${to})`} />
          </linearGradient>
          <g transform={`rotate(${tilt} 55 55)`}>
            {DRIPS.map(([dx, h]) => (
              <rect key={dx} x={55 + dx} y="60" width="3" height={h} rx="1.5" fill={`var(--color-a${drip})`} />
            ))}
            <text x="55" y="68" dy={BOUNCE} textAnchor="middle" fontSize="46" fontFamily="Bangers"
              fill={`url(#tag-${from}-${to})`} stroke="#0a0a0a" strokeWidth="6" paintOrder="stroke" strokeLinejoin="round">
              {word}
            </text>
          </g>
        </svg>
      ))}
    </div>
  )
}
