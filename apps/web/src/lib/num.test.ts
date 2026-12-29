import { describe, expect, test } from 'vitest'

import { cleanNum, numText, parseNum, RANGE, rangeError } from './num'

describe('sayi alanlari', () => {
  test('virgul de nokta da ondalik ayraci', () => {
    expect(parseNum(cleanNum('105,4', true))).toBe(105.4)
    expect(parseNum(cleanNum('105.4', true))).toBe(105.4)
  })

  test('ikinci ayrac sayiyi bozmaz, harf girmez', () => {
    expect(cleanNum('10,5,4kg', true)).toBe('10,54')
    expect(cleanNum('12.5', false)).toBe('125')
  })

  test('bos alan sifir degil', () => {
    expect(parseNum('')).toBeNull()
    expect(parseNum(',')).toBeNull()
    expect(numText(null)).toBe('')
    expect(numText(105.75)).toBe('105,75')
  })

  test('1054 kg yazim hatasi', () => {
    expect(rangeError('Kilo', 1054, RANGE.weight_kg)).toBe('Kilo 20–400 arasında olmalı.')
    expect(rangeError('Kilo', 105.4, RANGE.weight_kg)).toBeNull()
    expect(rangeError('Kilo', null, RANGE.weight_kg)).toBeNull()
  })
})
