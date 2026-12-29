import { useEffect, useState } from 'react'

import { cleanNum, numText, parseNum, type Range, rangeError } from '../lib/num'
import { setSection, useSections } from '../lib/ui'

type NumInputProps = Omit<React.ComponentProps<'input'>, 'type' | 'inputMode' | 'value' | 'onChange'> & {
  value: string
  onValue: (text: string) => void
  decimal?: boolean
}

/** Virgul de nokta da ondalik; type="number" neden degil: lib/num.ts. */
export function NumInput({ value, onValue, decimal = false, ...rest }: NumInputProps) {
  return (
    <input {...rest} type="text" inputMode={decimal ? 'decimal' : 'numeric'} value={value}
      onChange={(e) => onValue(cleanNum(e.target.value, decimal))} />
  )
}

interface NumberFieldProps {
  label: string
  unit?: string
  value: number | null | undefined
  step?: number
  range?: Range
  onCommit: (value: number | null) => void
}

/** Commits on blur / Enter, not on every keystroke, so a half-typed number is never saved. */
export function NumberField({ label, unit, value, step = 1, range, onCommit }: NumberFieldProps) {
  const [draft, setDraft] = useState(numText(value))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDraft(numText(value))
    setError(null)
  }, [value])

  const commit = () => {
    const parsed = parseNum(draft)
    if (parsed === null && draft !== '') return setDraft(numText(value))
    const bad = range ? rangeError(label, parsed, range) : null
    setError(bad)
    // Bos alana girip cikmak kayit degildir.
    if (!bad && (parsed !== null || value != null)) onCommit(parsed)
  }

  return (
    <>
    <label className="flex items-center justify-between gap-3 py-2">
      <span className="text-sm text-ink-dim">{label}</span>
      <span className="flex items-baseline gap-1">
        <NumInput
          decimal={!Number.isInteger(step)}
          value={draft}
          onValue={setDraft}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="w-20 rounded-field bg-glass-inset px-3 py-2 text-right text-base tabular-nums text-ink outline-none focus:ring-2 focus:ring-a1"
        />
        {unit && <span className="text-xs text-ink-faint">{unit}</span>}
      </span>
    </label>
    {error && <p role="alert" className="pb-1 text-right text-xs text-load">{error}</p>}
    </>
  )
}

interface CardProps {
  id?: string
  title: string
  /** Baslikta gorunen tek satir ozet: acmadan ne oldugu okunur (PLAN-UI S3). */
  summary?: string
  /** true ise native <details>; durum db.settings['ui_sections'] icinde saklanir. */
  collapsible?: boolean
  defaultOpen?: boolean
  children: React.ReactNode
}

const HEAD = 'text-[11px] font-medium uppercase tracking-wide text-ink-faint'

/**
 * Cam kart. `collapsible` verilirse native <details> ile katlanir - Radix ya da
 * baska bir kit gerekmiyor, klavye ve ekran okuyucu davranisi tarayicidan gelir.
 */
export function Card({ id, title, summary, collapsible, defaultOpen = false, children }: CardProps) {
  const sections = useSections()

  if (!collapsible) {
    return (
      <section id={id} className="glass-card mt-3 scroll-mt-2 p-4">
        <h2 className={`mb-1 ${HEAD}`}>{title}</h2>
        {children}
      </section>
    )
  }

  const key = id ?? title
  const open = sections[key] ?? defaultOpen

  return (
    <details
      id={id}
      open={open}
      onToggle={(e) => void setSection(key, e.currentTarget.open)}
      className="glass-card mt-3 scroll-mt-2 [&[open]_.chev]:rotate-90"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <h2 className={HEAD}>{title}</h2>
        {summary && <span className="ml-auto truncate text-xs text-ink-faint">{summary}</span>}
        <span aria-hidden className={`chev shrink-0 text-ink-faint transition-transform ${summary ? '' : 'ml-auto'}`}>
          ›
        </span>
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  )
}
