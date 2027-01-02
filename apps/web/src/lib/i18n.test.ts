import { readFileSync } from 'node:fs'

import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { applyCatalog, EXERCISES, search } from './exercises'
import { guideCatalog } from './guideCatalog'
import { type Locale, setLocale, t } from './i18n'
import { LANGS, pickLang } from './langs'
import { muscleTitle } from './muscleHeat'
import { shortName } from './shortNames'

/** Kilavuzun ekranlari; yeni ekran eklenince buraya yazilir. */
const FILES = ['../../../guide/src/Guide.tsx', '../../../guide/src/main.tsx', './muscleHeat.ts', '../vendor/evaVideo.js',
  ...['BodyFigure', 'Credits', 'Exercise', 'Exercises', 'FigureBodyPicker', 'Joystick', 'MoveList', 'MovingFigure', 'MuscleFigure', 'StageView', 'VideoPanel'].map((f) => `../ui/${f}.tsx`)]
const source = (file: string): string => readFileSync(new URL(file, import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, '')
const TURKISH = /[çğıöşüÇĞİÖŞÜ]/
/** Yalniz Turkcede gecenler: ceviri Almanca da olabilir. */
const ONLY_TURKISH = /[ğışĞİŞ]/

const own = EXERCISES
const turkish = guideCatalog(own)
const locales = await Promise.all(Object.entries(LANGS).filter(([code]) => code !== 'tr').map(async ([code, l]) => [code, (await l.load())!] as const))

test('dil: once secilen, sonra telefonun dili, yoksa Ingilizce', () => {
  expect(pickLang(null, ['de-DE', 'tr-TR', 'en-US'])).toBe('tr')
  expect(pickLang('en', ['tr-TR'])).toBe('en')
  expect(pickLang('xx', ['EN-gb'])).toBe('en')
  expect(pickLang(null, ['de', 'constructor'])).toBe('en')
  expect(pickLang(null, [])).toBe('en')
})

test('sozluk yokken yazi aynen kalir, yerler dolar', () => {
  expect(t('{n} hareket · {all} içinden', { n: 3, all: 96 })).toBe('3 hareket · 96 içinden')
})

describe.each(locales)('%s', (code, locale: Locale) => {
  beforeAll(() => { setLocale(locale); applyCatalog({ exercises: guideCatalog(own, locale) }) })
  afterAll(() => { setLocale(null); applyCatalog({ exercises: own }) })

  test('ekrandaki her yazinin cevirisi var', () => {
    expect(locale.code).toBe(code)
    const keys = Object.keys(locale.words)
    const longest = [...keys].sort((a, b) => b.length - a.length)
    for (const file of FILES) {
      const text = source(file)
      for (const [, a, b] of text.matchAll(/\bt\((?:[^'()]*\? )?'([^']+)'(?: : '([^']+)')?/g)) for (const key of [a, b]) if (key) expect(keys, file).toContain(key)
      // Ceviriden gecmeyen Turkce yazi kalmasin.
      const rest = longest.reduce((s, key) => s.replaceAll(key, ''), text).split('\n').filter((line) => TURKISH.test(line))
      expect(rest, file).toEqual([])
    }
    for (const e of turkish) for (const word of [e.equipment_tr, ...e.primary_tr, ...e.secondary_tr]) expect(keys, e.id).toContain(word)
  })

  test('yer tutucular korunur', () => {
    const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
    for (const [key, text] of Object.entries(locale.words)) expect(slots(text), key).toEqual(slots(key))
  })

  test('her hareket tam: adim sayisi, iki hata, uyari, dar listeye sigan tek kisa ad', () => {
    expect(Object.keys(locale.moves).sort()).toEqual(turkish.map((e) => e.id).sort())
    for (const e of turkish) {
      const m = locale.moves[e.id]!
      expect(m.steps.length, e.id).toBe(e.instructions.length)
      expect(new Set(m.mistakes.filter(Boolean)).size, e.id).toBe(2)
      expect(m.cue, e.id).not.toBe('')
      for (const s of m.short) expect(s.length, `${e.id}: ${s}`).toBeLessThanOrEqual(14)
    }
    expect(new Set(EXERCISES.map((e) => shortName(e).join('|'))).size).toBe(turkish.length)
    expect(new Set(EXERCISES.map((e) => e.name)).size).toBe(turkish.length)
  })

  test('katalogda ve kas adlarinda Turkce kalmaz', () => {
    for (const { id, name, short, instructions, cue, mistakes, equipment_tr, primary_tr, secondary_tr, aka, primary, secondary, load } of EXERCISES) {
      expect(JSON.stringify([name, short, instructions, cue, mistakes, equipment_tr, primary_tr, secondary_tr, aka, [...primary, ...secondary, ...load].map(muscleTitle)]), id).not.toMatch(ONLY_TURKISH)
    }
  })
})

test('Ingilizce arama: kas, alet ve gunluk ad', async () => {
  applyCatalog({ exercises: guideCatalog(own, await LANGS.en!.load()) })
  const ids = (q: string): string[] => search(q).map((e) => e.id)
  expect(ids('chest dumbbell')).toContain('Dumbbell_Flyes')
  expect(ids('chest dumbbell')).not.toContain('Leg_Press')
  expect(ids('arms')).toEqual(expect.arrayContaining(['Hammer_Curls', 'Triceps_Pushdown']))
  expect(ids('INCLINE')).toContain('Incline_Dumbbell_Press')
  expect(ids('calf')).toContain('Standing_Calf_Stretch')
  applyCatalog({ exercises: own })
})
