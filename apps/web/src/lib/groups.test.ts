import { expect, test } from 'vitest'

import { groupsTr } from './groups'

test('uc yazim tek bolgeye iner, taninmayan ad aynen kalir', () => {
  expect(groupsTr(['legs', 'bacak', 'gogus', 'chest', 'boyun'])).toEqual(['bacak', 'göğüs', 'boyun'])
})
