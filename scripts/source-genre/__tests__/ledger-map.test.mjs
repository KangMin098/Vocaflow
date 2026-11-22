// scripts/source-genre/__tests__/ledger-map.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { allocate, compareColumn, DOMAIN_TO_FIELD, GENRE_TO_MODE, GENRE_TO_REGISTER, LEDGER_DOMAINS, LEDGER_GENRES, mapLedgerSpan } from '../_ledger-map.mjs'
import { GENRE_VALUES } from '../_genre.mjs'

test('대응표는 원장 닫힌 값을 빠짐없이 덮고 규칙 닫힌 값만 낸다', () => {
  for (const g of LEDGER_GENRES) {
    assert.ok(g in GENRE_TO_MODE && g in GENRE_TO_REGISTER, g)
    assert.ok(GENRE_TO_MODE[g] === null || GENRE_VALUES.mode.includes(GENRE_TO_MODE[g]))
    assert.ok(GENRE_TO_REGISTER[g] === null || GENRE_VALUES.register.includes(GENRE_TO_REGISTER[g]))
  }
  for (const d of LEDGER_DOMAINS) {
    assert.ok(d in DOMAIN_TO_FIELD, d)
    assert.ok(DOMAIN_TO_FIELD[d] === null || GENRE_VALUES.field.includes(DOMAIN_TO_FIELD[d]))
  }
})

test('구간 대응', () => {
  assert.deepEqual(mapLedgerSpan({ genre: 'news_report', domain: 'science_nature' }), { mode: 'exposition', register: 'news', field: 'natural' })
  assert.deepEqual(mapLedgerSpan({ genre: 'other', domain: 'education_language' }), { mode: null, register: null, field: null })
})

test('비교 네 갈래', () => {
  assert.equal(compareColumn('argument', 'argument'), 'match')
  assert.equal(compareColumn('argument', 'exposition'), 'mismatch')
  assert.equal(compareColumn(null, 'exposition'), 'unmapped')
  assert.equal(compareColumn('argument', null), 'unjudged')
})

test('비례 배분 합과 상한', () => {
  const a = allocate([{ key: 'a', n: 700 }, { key: 'b', n: 200 }, { key: 'c', n: 100 }], 300)
  assert.deepEqual([...a.values()].reduce((s, v) => s + v, 0), 300)
  assert.equal(a.get('a'), 210)
  const small = allocate([{ key: 'a', n: 2 }, { key: 'b', n: 1 }], 300)
  assert.equal(small.get('a') + small.get('b'), 3)
  const tiny = allocate([{ key: 'x', n: 1 }, { key: 'y', n: 1000 }], 10)
  assert.equal(tiny.get('x') + tiny.get('y'), 10)
})
