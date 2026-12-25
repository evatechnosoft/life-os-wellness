import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { sleepNights } from './import_samsung.mjs'

// 20->21 ve 21->22 Aralik gecelerinin gercek satirlari (Samsung disa aktarimi 22.12).
function sleepFixture() {
  const dir = mkdtempSync(join(tmpdir(), 'sh-sleep-'))
  const S = 'com.samsung.health.sleep.'
  writeFileSync(join(dir, 'com.samsung.shealth.sleep.1.csv'), [
    'meta,1,2',
    `sleep_score,sleep_duration,${S}start_time,${S}end_time,${S}time_offset`,
    '50,325,2026-12-20 21:05:00.000,2026-12-21 02:30:00.000,UTC+0300',
    '15,95,2026-12-21 03:36:00.000,2026-12-21 05:11:00.000,UTC+0300', // ayni gecenin ikinci parcasi
    '17,67,2026-12-21 13:58:00.000,2026-12-21 15:05:00.000,UTC+0300', // ogleden sonra sekerleme: alinmaz
    '42,456,2026-12-21 21:19:00.000,2026-12-22 04:55:00.000,UTC+0300',
  ].join('\n') + '\n')
  // Horlama: 20->21 gecesinin 30 epizodu [baslangic UTC, sn]. 21->22 icin disa aktarimda satir yok.
  const snores = [
    ['2026-12-20 21:45:07', 60], ['2026-12-20 21:49:27', 80], ['2026-12-20 22:00:47', 140], ['2026-12-20 22:03:27', 80],
    ['2026-12-20 22:09:07', 80], ['2026-12-20 22:11:07', 140], ['2026-12-20 22:16:07', 60], ['2026-12-20 22:17:47', 80],
    ['2026-12-20 22:22:27', 80], ['2026-12-20 22:24:27', 100], ['2026-12-20 22:33:47', 60], ['2026-12-20 22:38:27', 120],
    ['2026-12-20 22:40:47', 100], ['2026-12-20 22:44:47', 60], ['2026-12-20 22:48:27', 60], ['2026-12-20 22:49:47', 60],
    ['2026-12-20 22:52:47', 100], ['2026-12-20 22:54:47', 160], ['2026-12-20 23:10:07', 160], ['2026-12-20 23:19:47', 60],
    ['2026-12-21 00:31:27', 140], ['2026-12-21 00:35:47', 60], ['2026-12-21 00:38:27', 80], ['2026-12-21 00:40:47', 160],
    ['2026-12-21 00:44:27', 80], ['2026-12-21 00:46:07', 180], ['2026-12-21 00:54:27', 140], ['2026-12-21 01:00:47', 240],
    ['2026-12-21 04:22:38', 140], ['2026-12-21 04:28:38', 120],
  ]
  writeFileSync(join(dir, 'com.samsung.shealth.sleep_snoring.1.csv'),
    'meta,1,2\nduration,start_time,time_offset\n' +
    snores.map(([t, sec]) => `${sec * 1000},${t}.480,UTC+0300`).join('\n') + '\n')
  const O = 'com.samsung.health.oxygen_saturation.'
  writeFileSync(join(dir, 'com.samsung.shealth.tracker.oxygen_saturation.1.csv'), [
    'meta,1,2',
    `tag_id,${O}low_duration,${O}max,${O}min,${O}spo2,${O}start_time,${O}end_time`,
    '31301,687,97.0,74.0,90.0,2026-12-20 21:05:00.000,2026-12-21 02:30:00.000',
    '31301,941,95.0,76.0,90.0,2026-12-21 03:36:00.000,2026-12-21 05:11:00.000',
    '31301,2133,95.0,70.0,85.0,2026-12-21 21:19:00.000,2026-12-22 05:15:00.000',
  ].join('\n') + '\n')
  return dir
}

test('sleepNights: 20->21.12 gecesi - iki oturum tek gece, horlama 53 dk', () => {
  const n = Object.fromEntries(sleepNights(sleepFixture()))['2026-12-21']
  // UTC 20'sindeki ve 21'indeki horlama ayni geceye duser (eski hata: ikiye bolunuyordu).
  // Beklenen = export CSV'sindeki (sleep_snoring, 22.12) 30 epizodun ham toplami:
  // 3180 sn = 53 dk. Onceki 51 Dean'in hafizasindan yazilmisti, ekrandan okunmamisti.
  assert.equal(n.snore_min, 53)
  assert.equal(n.sleep_min, 325 + 95, 'sekerleme geceye eklenmez')
  assert.equal(n.bedtime_min, 5)              // 00:05
  assert.equal(n.waketime_min, 8 * 60 + 11)   // 08:11
  assert.equal(n.sleep_score, 50)             // uzun oturumun skoru
  assert.equal(n.spo2_pct, 90)
  assert.equal(n.spo2_low_pct, 74)
  assert.equal(n.spo2_below90_min, Math.round((687 + 941) / 60))
})

test('sleepNights: 21->22.12 gecesi - uyku 00:19-07:55, SpO2 85/70, %90 alti 36 dk', () => {
  const nights = Object.fromEntries(sleepNights(sleepFixture()))
  assert.deepEqual(Object.keys(nights), ['2026-12-21', '2026-12-22'])
  const n = nights['2026-12-22']
  assert.equal(n.bedtime_min, 19)
  assert.equal(n.waketime_min, 7 * 60 + 55)
  assert.equal(n.sleep_min, 456)
  assert.equal(n.sleep_score, 42)
  assert.equal(n.spo2_pct, 85)
  assert.equal(n.spo2_low_pct, 70)
  assert.equal(n.spo2_below90_min, 36)
})

// 24->25.12: Samsung ekrani birlesik puani (74) gosterir, uzun parcaninkini (55) degil.
test('sleepNights: bolunmus gecede puan sleep_combined kaydindan gelir', () => {
  const dir = sleepFixture()
  const S = 'com.samsung.health.sleep.'
  writeFileSync(join(dir, 'com.samsung.shealth.sleep.1.csv'), [
    'meta,1,2',
    `combined_id,sleep_score,sleep_duration,${S}start_time,${S}end_time,${S}time_offset`,
    'c1,54,165,2026-12-24 19:51:00.000,2026-12-24 22:36:00.000,UTC+0300',
    'c1,55,360,2026-12-24 22:57:00.000,2026-12-25 04:57:30.000,UTC+0300',
  ].join('\n') + '\n')
  writeFileSync(join(dir, 'com.samsung.shealth.sleep_combined.1.csv'), 'meta,1\ndatauuid,sleep_score\nc1,74\n')
  const n = Object.fromEntries(sleepNights(dir))['2026-12-25']
  assert.equal(n.sleep_score, 74)
  assert.equal(n.sleep_min, 165 + 360)
})

// Samsung uygulamasi bu gece 41 dk horlama gosteriyor, ama 22.12 disa aktariminda
// o gecenin horlama satiri yok (son satir 21.12 04:28 UTC). Yeni bir disa aktarim
// gelince bu test 41 ile degistirilmeli; o zamana kadar kirmizi birakilir.
// Not: 41 Dean'in hafizasindan yaklasik bir deger; yeni export gelince ham toplamla degistirilir.
test('sleepNights: 21->22.12 horlama 41 dk (Samsung ekrani)', { todo: 'disa aktarimda o gecenin horlama satiri yok' }, () => {
  const n = Object.fromEntries(sleepNights(sleepFixture()))['2026-12-22']
  assert.equal(n.snore_min, 41)
})
