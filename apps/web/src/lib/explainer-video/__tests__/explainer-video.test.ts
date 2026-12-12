// apps/web/src/lib/explainer-video/__tests__/explainer-video.test.ts
// 설명 영상 공통 계산 · 스토리보드 계약(길이 40~60초 · 자막 숫자는 슬롯만 · 슬롯은 입력이 채움) · 입력 만들기.

import { describe, expect, it } from 'vitest'

import type { RungExcerpt } from '@/lib/curriculum/excerpt'
import type { CurriculumData, RungView } from '@/lib/curriculum/load'
import { emptySupply } from '@/lib/curriculum/readiness'

import { buildExplainerInput, pickReadableExcerpt } from '../input'
import { STORYBOARDS } from '../storyboards'
import {
  MAX_SECONDS,
  MIN_SECONDS,
  fillCaption,
  isReady,
  keyAction,
  mmss,
  sceneAt,
  sceneStart,
  slotNames,
  totalSeconds,
} from '../timeline'
import type { Storyboard } from '../types'

const boards = Object.values(STORYBOARDS) as Storyboard[]

function rung(level: number, book: number, article: number): RungView {
  const supply = emptySupply()
  supply.book.published = book
  supply.article.published = article
  return { level, capability: `칸${level}`, supply } as unknown as RungView
}

const data: CurriculumData = {
  rungs: Array.from({ length: 12 }, (_, l) => rung(l, l === 5 ? 9 : 1, l === 5 ? 30 : 2)),
  supplyAvailable: true,
  levelsAvailable: true,
}

function excerpt(level: number, knownPct: number, nNew: number): RungExcerpt {
  return {
    level,
    title: `t${level}`,
    knownPct,
    tokens: [
      { text: 'a', state: 'known' },
      { text: ' ', state: 'plain' },
      ...Array.from({ length: nNew }, () => ({ text: 'zz', state: 'new' as const })),
    ],
  }
}

describe('스토리보드 계약', () => {
  it('①·② 가 등록돼 있다', () => {
    expect(STORYBOARDS.ladder?.order).toBe(1)
    expect(STORYBOARDS.readable?.order).toBe(2)
  })

  for (const sb of boards) {
    describe(sb.title, () => {
      it(`편 길이 ${MIN_SECONDS}~${MAX_SECONDS}초`, () => {
        const t = totalSeconds(sb)
        expect(t).toBeGreaterThanOrEqual(MIN_SECONDS)
        expect(t).toBeLessThanOrEqual(MAX_SECONDS)
      })
      it('장면 id 유일 · 포스터 장면이 범위 안', () => {
        expect(new Set(sb.scenes.map((s) => s.id)).size).toBe(sb.scenes.length)
        expect(sb.posterScene).toBeGreaterThanOrEqual(0)
        expect(sb.posterScene).toBeLessThan(sb.scenes.length)
      })
      it('자막에 숫자를 손으로 쓰지 않는다(I5) — 숫자는 슬롯으로만', () => {
        for (const s of sb.scenes) {
          expect(s.caption.replace(/\{[a-zA-Z0-9]+\}/g, '')).not.toMatch(/[0-9]/)
          expect(s.fallback ?? '').not.toMatch(/[0-9{}]/)
        }
      })
      it('입력이 채우는 슬롯만 쓴다', () => {
        const input = buildExplainerInput(data, [excerpt(3, 95, 2)])
        for (const s of sb.scenes) {
          for (const k of slotNames(s.caption)) expect(Object.keys(input.slots)).toContain(k)
          expect(fillCaption(s, input.slots)).not.toBeNull()
        }
      })
    })
  }
})

describe('timeline', () => {
  const sb = STORYBOARDS.ladder!
  it('sceneAt — 장면 경계와 끝', () => {
    expect(sceneAt(sb, 0)).toEqual({ index: 0, p: 0 })
    expect(sceneAt(sb, sceneStart(sb, 2))).toEqual({ index: 2, p: 0 })
    expect(sceneAt(sb, totalSeconds(sb) + 5)).toEqual({ index: sb.scenes.length - 1, p: 1 })
    expect(sceneAt(sb, sb.scenes[0]!.seconds / 2).p).toBeCloseTo(0.5)
  })
  it('fillCaption — 실측을 채우고, 비면 대체 자막', () => {
    const supply = sb.scenes.find((s) => s.id === 'supply')!
    expect(fillCaption(supply, { books: 1234, articles: 5 })).toBe('지금 칸마다 놓인 책 1,234권 · 글 5편')
    expect(fillCaption(supply, { books: null, articles: 5 })).toBe(supply.fallback)
    expect(fillCaption({ id: 'x', seconds: 1, caption: '{a}' }, {})).toBeNull()
  })
  it('keyAction', () => {
    expect(keyAction(' ')).toBe('toggle')
    expect(keyAction('k')).toBe('toggle')
    expect(keyAction('ArrowRight')).toBe('next')
    expect(keyAction('ArrowLeft')).toBe('prev')
    expect(keyAction('Home')).toBe('start')
    expect(keyAction('End')).toBe('end')
    expect(keyAction('a')).toBeNull()
  })
  it('mmss', () => {
    expect(mmss(47)).toBe('0:47')
    expect(mmss(61.9)).toBe('1:01')
  })
})

describe('buildExplainerInput', () => {
  it('공급 합계 · 가장 많은 칸 · 정의값', () => {
    const input = buildExplainerInput(data, [])
    expect(input.slots.books).toBe(9 + 11)
    expect(input.slots.articles).toBe(30 + 22)
    expect(input.slots.peakLevel).toBe(5)
    expect(input.slots.rungs).toBe(12)
    expect(input.slots.coverage).toBe(95)
    expect(input.excerpt).toBeNull()
    expect(isReady(STORYBOARDS.readable!, input)).toBe(false)
    expect(isReady(STORYBOARDS.ladder!, input)).toBe(true)
  })
  it('공급을 못 읽으면 null — 0 으로 접지 않는다', () => {
    const input = buildExplainerInput({ ...data, supplyAvailable: false, rungs: data.rungs.map((r) => ({ ...r, supply: null })) }, [])
    expect(input.slots.books).toBeNull()
    expect(input.slots.peakLevel).toBeNull()
    expect(input.rungs.every((r) => r.published === null)).toBe(true)
  })
  it('지도를 못 읽으면 ① 도 그리지 않는다', () => {
    expect(isReady(STORYBOARDS.ladder!, buildExplainerInput({ rungs: [], supplyAvailable: false, levelsAvailable: false }, []))).toBe(false)
  })
  it('토막 고르기 — 95% 에 가깝고 새 낱말이 있는 것', () => {
    expect(pickReadableExcerpt([excerpt(6, 99, 1), excerpt(2, 94, 2), excerpt(4, 95, 0)])?.level).toBe(2)
    const input = buildExplainerInput(data, [excerpt(3, 95, 2)])
    expect(input.slots).toMatchObject({ exLevel: 3, exKnownPct: 95, exNewCount: 2, exCounted: 3 })
  })
})
