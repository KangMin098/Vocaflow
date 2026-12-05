// apps/web/src/lib/learner/__tests__/hub-composition.test.ts
import { describe, expect, it } from 'vitest'

import {
  bandTransition,
  composeHub,
  ladderStrip,
  parseBandChange,
  userDismissKey,
} from '../hub-composition'

describe('composeHub', () => {
  it('미취학 — 큰 카드 셋만, 기존 오늘 없음', () => {
    const c = composeHub({ band: 'preschool', diagnosed: true, vLevel: 0 })
    expect(c.mode).toBe('preschool')
    expect(c.showExisting).toBe(false)
    expect(c.cards.map((x) => x.key)).toEqual(['sound', 'picture_word', 'line_book'])
  })

  it('미취학 한 줄 책 — 책이 없으면 준비 중(주소 없음)', () => {
    const none = composeHub({ band: 'preschool', diagnosed: false, vLevel: null })
    const book = none.cards.find((x) => x.key === 'line_book')!
    expect(book.ready).toBe(false)
    expect(book.href).toBeNull()
    const has = composeHub({ band: 'preschool', diagnosed: false, vLevel: null, kidsBookHref: '/library/books/x' })
    expect(has.cards.find((x) => x.key === 'line_book')).toMatchObject({ ready: true, href: '/library/books/x' })
  })

  it('과정 화면 준비 여부를 덮어쓸 수 있다', () => {
    const c = composeHub({ band: 'preschool', diagnosed: false, vLevel: null, ready: { '/play': true } })
    expect(c.cards[0]!.ready).toBe(true)
  })

  it('초등 — 셋 + 책 한 권', () => {
    const c = composeHub({ band: 'elementary', diagnosed: true, vLevel: 2 })
    expect(c.cards).toHaveLength(3)
    expect(c.showBook).toBe(true)
    expect(c.showExisting).toBe(false)
  })

  it('중등·고등 — 진단된 칸이 있어야 띠', () => {
    expect(composeHub({ band: 'middle', diagnosed: true, vLevel: 4 })).toMatchObject({ mode: 'ladder', showLadder: true, showExisting: true })
    expect(composeHub({ band: 'high', diagnosed: false, vLevel: 6 })).toMatchObject({ mode: 'default', showLadder: false })
    expect(composeHub({ band: 'high', diagnosed: true, vLevel: null }).showLadder).toBe(false)
  })

  it('일반 — 트랙 먼저 + 기존 오늘', () => {
    expect(composeHub({ band: 'general', diagnosed: false, vLevel: null })).toMatchObject({ mode: 'track', showTrack: true, showExisting: true })
  })

  it('구간 모름 — 기존 그대로', () => {
    expect(composeHub({ band: null, diagnosed: true, vLevel: 3 })).toMatchObject({ mode: 'default', showExisting: true, cards: [] })
  })
})

describe('ladderStrip', () => {
  it('미진단이면 null', () => {
    expect(ladderStrip(4, false)).toBeNull()
  })
  it('다음 칸 · 지나온 칸(현재 위는 버린다)', () => {
    expect(ladderStrip(4, true, [2, 3, 9])).toEqual({ current: 4, next: 5, passed: [2, 3, 4] })
  })
  it('V11 은 다음 칸 없음', () => {
    expect(ladderStrip(11, true)?.next).toBeNull()
  })
})

describe('bandTransition', () => {
  it('흔한 범위를 넘으면 다음 구간', () => {
    expect(bandTransition('elementary', 4, true)).toMatchObject({ from: 'elementary', to: 'middle', level: 4 })
    expect(bandTransition('middle', 6, true)?.to).toBe('high')
    expect(bandTransition('high', 8, true)?.to).toBe('general')
    expect(bandTransition('preschool', 2, true)?.to).toBe('elementary')
  })
  it('범위 안 · 미진단 · 일반 · 구간 모름은 묻지 않는다', () => {
    expect(bandTransition('elementary', 3, true)).toBeNull()
    expect(bandTransition('elementary', 9, false)).toBeNull()
    expect(bandTransition('general', 11, true)).toBeNull()
    expect(bandTransition(null, 5, true)).toBeNull()
  })
  it('저장 키는 구간 쌍 + 사용자', () => {
    const t = bandTransition('middle', 7, true)!
    expect(userDismissKey(t.dismissKey, 'u1')).toBe('vf:hub:band-transition:middle>high:u1')
  })
})

describe('parseBandChange', () => {
  it('to 만 받는다', () => {
    expect(parseBandChange({ to: 'high' })).toEqual({ to: 'high' })
    expect(parseBandChange({ to: 'adult' })).toBeNull()
    expect(parseBandChange(null)).toBeNull()
    expect(parseBandChange([])).toBeNull()
  })
})
