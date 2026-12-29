// apps/web/src/lib/play-factory/__tests__/listen-read-v15.test.ts
// 계약 판 15(열리는 책 18차) — 꾸러미 elements.listen_read = { version 1, press_words, basis } · 해시에서 뺌 · 앱은 값이 있으면 그 목록을 쓴다.
import { describe, expect, it, vi } from 'vitest'
import { BUNDLE_HASH_EXCLUDED_KEYS, bundleTemplate, checkBookBundle, checkListenRead, readListenRead, type PlayBookBundleElements } from '../book-bundle'
import { bundleSha256 } from '../book-bundle-hash'
import { devOpenOf, type StockBook } from '../band-stock'
import { readAloudMaterial } from '../band-stock-server'
import { listenReadChoice } from '../read-aloud-words'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('쓰지 않음') } }))

const basis = { words: 'r16 frequent-300-final', names: 'names-v14', threshold: 0.95 }
const texts = ['The hawkers shout in the busy market.', 'Grandma carries berries and a cupboard key.', 'The dog barked, grabbed it and replied. I was scared, shining.']

describe('checkListenRead — 판 15 형식', () => {
  it('소문자 · 중복 없음 · 쪽 글 꼴 또는 원형(-s·-es·-ies·-ied·-ed·-ing·겹자음) · basis 셋이면 통과', () => {
    expect(checkListenRead({ version: 1, press_words: ['hawkers', 'hawker', 'berry', 'cupboard', 'busy'], basis }, texts)).toEqual([])
    expect(checkListenRead({ version: 1, press_words: ['bark', 'barked', 'grab', 'reply', 'scare', 'shine'], basis }, texts)).toEqual([])
    expect(checkListenRead({ version: 1, press_words: [], basis }, texts)).toEqual([])
  })
  it('대문자·중복·쪽 글에 없는 낱말·판·basis 를 잡는다', () => {
    expect(checkListenRead({ version: 2, press_words: [], basis }, texts)).toEqual(['들으며 읽기: 판 1(version 1)'])
    const bad = checkListenRead({ version: 1, press_words: ['Hawkers', 'busy', 'busy', 'tiger'], basis: { words: 'x', names: '', threshold: 2 } }, texts)
    expect(bad).toEqual([
      '들으며 읽기: 소문자 낱말만 Hawkers',
      '들으며 읽기: 중복 busy',
      '들으며 읽기: 쪽 글에 없는 낱말 tiger',
      '들으며 읽기: basis(words · names · threshold 0~1)',
    ])
    expect(checkListenRead({ version: 1, basis }, texts)).toEqual(['들으며 읽기: press_words 배열'])
  })
  it('checkBookBundle 에 이어진다 — 좋은 칸은 문제를 더하지 않고, 쪽 글에 없는 낱말은 문제로', () => {
    const ctx = { pageCount: 2, bookTexts: texts, allowed: new Set<string>(), hasApprovedEdition: false }
    const base = checkBookBundle(bundleTemplate(), ctx).issues
    const good = checkBookBundle({ ...bundleTemplate(), listen_read: { version: 1, press_words: ['hawkers'], basis } }, ctx).issues
    expect(good).toEqual(base)
    const off = checkBookBundle({ ...bundleTemplate(), listen_read: { version: 1, press_words: ['tiger'], basis } }, ctx).issues
    expect(off.filter((i) => !base.includes(i))).toEqual(['들으며 읽기: 쪽 글에 없는 낱말 tiger'])
  })
})

describe('readListenRead · 해시', () => {
  it('판 1 모양이면 소문자·중복 없음, 아니면 null', () => {
    expect(readListenRead({ listen_read: { version: 1, press_words: [' Bunny ', 'bunny', 'flute', 3], basis } })).toEqual(['bunny', 'flute'])
    expect(readListenRead({ listen_read: { version: 2, press_words: ['a'] } })).toBeNull()
    expect(readListenRead({})).toBeNull()
    expect(readListenRead(null)).toBeNull()
  })
  it('listen_read 는 해시에서 뺀다 — 칸을 넣어도 bundleSha256 그대로', () => {
    expect(BUNDLE_HASH_EXCLUDED_KEYS).toContain('listen_read')
    const e = bundleTemplate()
    const withLr: PlayBookBundleElements = { ...e, listen_read: { version: 1, press_words: ['bunny'], basis } }
    expect(bundleSha256(withLr)).toBe(bundleSha256(e))
  })
})

describe('앱 연결 — 값이 있으면 그 목록', () => {
  const lemmas = Array.from({ length: 20 }, (_, i) => `w${i}`)
  it('listenReadChoice: pressWords 를 주면 계산 대신 그 목록 · 비율도 그 수로', () => {
    const known = new Set(lemmas.slice(0, 18))
    expect(listenReadChoice({ lemmas, known, island: 4, hasClear: true }).mode).toBeNull() // 계산: 모름 2 → 90%
    expect(listenReadChoice({ lemmas, known, island: 4, hasClear: true, pressWords: ['W19'] })).toEqual({ mode: 'listen_read', ratio: 0.95, pressWords: ['w19'] })
    expect(listenReadChoice({ lemmas, known, island: 4, hasClear: true, pressWords: [] }).mode).toBe('solo')
    expect(listenReadChoice({ lemmas, known, island: 4, hasClear: true, pressWords: null }).pressWords).toEqual(['w18', 'w19'])
  })
  it('readAloudMaterial → pressWords(칸 있을 때만) → devOpenOf 그대로', () => {
    const ills = [{ idx: 0, alt: 'A bunny plays the flute.' }]
    const m = readAloudMaterial({ listen_read: { version: 1, press_words: ['bunny', 'flute'], basis } }, ills)
    expect(m.pressWords).toEqual(['bunny', 'flute'])
    expect('pressWords' in readAloudMaterial({}, ills)).toBe(false)
    const b: StockBook = {
      bookId: 'b', title: 'B', island: 4, status: 'approved', release: 'prod', ageBand: 'kids', licenseOk: true,
      narration: { sentences: 2, clearDone: 2, storyDone: 2 }, usage: ({ read: { status: 'confirmed', bands: ['3-4'] } }) as unknown as StockBook['usage'],
      seaStage: null, wordCount: 20, meaningLemmas: ['bunny', 'flute'], premeetWords: [],
    }
    expect('pressWords' in devOpenOf([b])[0]).toBe(false)
    expect(devOpenOf([{ ...b, pressWords: ['flute'] }])[0].pressWords).toEqual(['flute'])
  })
})
