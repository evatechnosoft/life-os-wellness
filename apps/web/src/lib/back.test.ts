import { expect, test, vi } from 'vitest'

import { goBack, pushLayer } from './back'

test('geri tusu once en son acilani kapatir, acik sey kalmayinca uygulamaya birakir', () => {
  const page = vi.fn()
  const sheet = vi.fn()
  const dropPage = pushLayer(page)
  const dropSheet = pushLayer(sheet)

  expect(goBack()).toBe(true)
  expect(sheet).toHaveBeenCalledOnce()
  expect(page).not.toHaveBeenCalled()

  dropSheet()
  goBack()
  expect(page).toHaveBeenCalledOnce()

  dropPage()
  expect(goBack()).toBe(false)
})
