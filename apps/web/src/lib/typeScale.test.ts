import { expect, test } from 'vitest'

const files = import.meta.glob('../**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

test('screens use only the four sizes defined in index.css', () => {
  expect(Object.keys(files).length).toBeGreaterThan(20)
  const stray = Object.entries(files).flatMap(([file, text]) =>
    (text.match(/\btext-(?:\[[\d.]+(?:px|rem|em)\]|base|xl|[3-9]xl)(?![\w-])/g) ?? []).map((c) => `${file}: ${c}`))
  expect(stray).toEqual([])
})
