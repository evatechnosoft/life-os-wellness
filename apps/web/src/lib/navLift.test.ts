import { expect, test } from 'vitest'

import { navLift } from './navLift'

const button = { top: 840, bottom: 900 }

test('the button stays in its corner while the chat box is elsewhere or missing', () => {
  expect(navLift(button, undefined)).toBe(0)
  expect(navLift(button, { top: 920, bottom: 980 })).toBe(0)
  expect(navLift(button, { top: 700, bottom: 760 })).toBe(0)
})

test('over the chat box it moves just above it, wherever the box is', () => {
  for (const top of [780, 830, 860, 905]) expect(button.bottom - navLift(button, { top, bottom: top + 62 }), String(top)).toBe(top - 10)
})
