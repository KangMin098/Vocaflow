// apps/web/src/lib/csat/pilot/__tests__/forms.test.ts
import { describe, expect, it } from 'vitest'

import { requiresAuth } from '@/lib/auth/protected-routes'
import { LURE_BRANCHES } from '@/lib/csat/method/lure-names'

import {
  PILOT_FORMS,
  PILOT_REASONS,
  chooseAnswer,
  emptyAnswer,
  isComplete,
  isParticipantCode,
  itemRecord,
  pilotRecord,
  recordFileName,
  setReason,
  toggleElim,
  togglePick,
  type ItemAnswer,
} from '../forms'
import { pilotScreenItems, pilotSwitch } from '../server'

const HOLDOUT = ['2026', 'M2706', 'M2609', '2019', 'M2106', '2023', 'M2409', '2018']

describe('시범 문항 고정표', () => {
  it('전 · 후 판은 갈래당 1문항, 서로 다른 문항, 홀드아웃 회차 없음', () => {
    for (const form of ['pre', 'post'] as const) {
      expect(PILOT_FORMS[form].map((r) => r.branch).sort()).toEqual(['A', 'B', 'C', 'D'])
      for (const r of PILOT_FORMS[form]) expect(HOLDOUT).not.toContain(r.id.split('#')[0])
    }
    const pre = new Set(PILOT_FORMS.pre.map((r) => r.id))
    expect(PILOT_FORMS.post.some((r) => pre.has(r.id))).toBe(false)
  })

  it('이유 선택지는 쉬운 말 7개 — 원장 갈래 이름을 쓰지 않는다', () => {
    expect(PILOT_REASONS).toHaveLength(7)
    for (const r of PILOT_REASONS) expect(LURE_BRANCHES).not.toContain(r)
  })

  it('기능 스위치 — 기본 꺼짐, 프로덕션은 스위치와 무관하게 꺼짐', () => {
    expect(pilotSwitch(undefined, 'development')).toBe(false)
    expect(pilotSwitch('0', 'development')).toBe(false)
    expect(pilotSwitch('1', 'development')).toBe(true)
    expect(pilotSwitch('1', 'test')).toBe(true)
    expect(pilotSwitch('1', 'production')).toBe(false)
  })

  it('화면 데이터는 이름 · 갈래 · 문장 길이뿐 — 인용 · 앵커 · 정답 칸이 없다', () => {
    const items = pilotScreenItems()
    for (const form of ['pre', 'post'] as const) {
      expect(items[form]).toHaveLength(4)
      for (const it of items[form]) {
        expect(Object.keys(it).sort()).toEqual(['branch', 'id', 'label', 'sentences'])
        expect(it.sentences.length).toBeGreaterThan(2)
        expect(it.sentences.every((n) => typeof n === 'number')).toBe(true)
      }
    }
    expect(JSON.stringify(items)).not.toMatch(/answer|reveal|anchor|trap|reject/i)
  })

  it('/csat/pilot 은 로그인 없이 열리고 나머지 /csat 은 그대로 보호된다', () => {
    expect(requiresAuth('/csat/pilot')).toBe(false)
    expect(requiresAuth('/csat')).toBe(true)
    expect(requiresAuth('/csat/item/x')).toBe(true)
    expect(requiresAuth('/csat/pilotx')).toBe(true)
  })
})

describe('문항 답 진행', () => {
  it('근거 문장은 최대 2개 · 차례대로 · 다시 누르면 빠진다', () => {
    let a = togglePick(emptyAnswer(), 5)
    a = togglePick(a, 2)
    a = togglePick(a, 7)
    expect(a.picks).toEqual([5, 2])
    a = togglePick(a, 5)
    expect(a.picks).toEqual([2])
  })

  it('답은 거를 수 없고, 거른 선지는 둘까지', () => {
    let a = chooseAnswer(emptyAnswer(), 3)
    a = toggleElim(a, 3)
    expect(a.elims).toEqual([])
    a = toggleElim(toggleElim(toggleElim(a, 1), 2), 4)
    expect(a.elims.map((e) => e.option)).toEqual([1, 2])
    a = chooseAnswer(a, 1)
    expect(a.elims.map((e) => e.option)).toEqual([2])
  })

  it('닫힌 목록 밖 이유는 받지 않고, 넷을 다 채워야 완료', () => {
    let a: ItemAnswer = { ...chooseAnswer(togglePick(emptyAnswer(), 4), 2), seen: false }
    a = toggleElim(toggleElim(a, 1), 5)
    expect(isComplete(a)).toBe(false)
    a = setReason(a, 1, '아무 이유')
    expect(a.elims[0].reason).toBeNull()
    a = setReason(setReason(a, 1, PILOT_REASONS[0]), 5, PILOT_REASONS[6])
    expect(isComplete(a)).toBe(true)
    const rec = itemRecord(PILOT_FORMS.pre[0], a, 1_000, 61_400)
    expect(rec).toEqual({
      item_id: PILOT_FORMS.pre[0].id,
      branch: 'A',
      seen_before: false,
      evidence_picks: [{ sentence: 4, order: 1 }],
      answer: 2,
      eliminated: [{ option: 1, reason: PILOT_REASONS[0] }, { option: 5, reason: PILOT_REASONS[6] }],
      seconds: 60,
    })
    const full = pilotRecord(' P-01 ', 'pre', [rec], 0, 61_400)
    expect(full.code).toBe('P-01')
    expect(recordFileName(full)).toBe('csat-pilot-P-01-pre.json')
    expect(() => itemRecord(PILOT_FORMS.pre[0], emptyAnswer(), 0, 1)).toThrow()
  })

  it('참가 코드는 영문 · 숫자 · 붙임표만', () => {
    expect(isParticipantCode('P-01')).toBe(true)
    expect(isParticipantCode('홍길동')).toBe(false)
    expect(isParticipantCode('a')).toBe(false)
  })
})
