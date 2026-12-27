// apps/web/src/app/kids/_data/__tests__/unit-precheck.test.ts
// 들머리 확인 어댑터(계약 판 8 §24) — 플래그 기본 꺼짐 · 개발 판 읽기 · 화면 꼴에 정답 없음 · 서버 판정 경계.
import { describe, expect, it, vi } from 'vitest'
import bundle from '@/lib/play-factory/precheck/island23-precheck.json'
import type { PrecheckMedia, UnitPrecheck } from '@/lib/play-factory/unit-precheck'
import { gradePrecheck, NO_PRECHECK_MEDIA, precheckScreen, precheckUnitFor, unitPrecheckEnabled } from '../unit-precheck'

vi.mock('server-only', () => ({}))

const media: PrecheckMedia = {
  itemAudio: (unitId, n) => `/api/kids/precheck/${unitId}/${n}.mp3`,
  optionMedia: (unitId, n, i) => ({ audio: `/api/kids/precheck/${unitId}/${n}-${i}.mp3` }),
}
const unit = (id: string) => precheckUnitFor(bundle, id, 'development')!

describe('플래그', () => {
  it('기본 꺼짐 — PLAY_UNIT_PRECHECK=on 일 때만', () => {
    expect(unitPrecheckEnabled({})).toBe(false)
    expect(unitPrecheckEnabled({ PLAY_UNIT_PRECHECK: '1' })).toBe(false)
    expect(unitPrecheckEnabled({ PLAY_UNIT_PRECHECK: 'true' })).toBe(false)
    expect(unitPrecheckEnabled({ PLAY_UNIT_PRECHECK: 'on' })).toBe(true)
  })
})

describe('precheckUnitFor', () => {
  it("release 'dev' 묶음은 개발에서만", () => {
    expect(bundle.release).toBe('dev')
    expect(precheckUnitFor(bundle, 'i2-l06-u1', 'development')?.items).toHaveLength(5)
    expect(precheckUnitFor(bundle, 'i2-l06-u1', 'production')).toBeNull()
    expect(precheckUnitFor(bundle, 'i2-l06-u1', 'test')).toBeNull()
  })
  it('두 AI 가 모두 승인한 유닛(dev_unit_ids)만 — 목록 밖 유닛·없는 유닛·깨진 묶음은 null', () => {
    // 승인 목록은 검수 회차마다 늘어난다 — 묶음에 있지만 목록 밖인 유닛을 그때그때 고른다.
    const outside = bundle.units.find(u => !bundle.dev_unit_ids.includes(u.unit_id))?.unit_id
    expect(outside).toBeTruthy()
    expect(precheckUnitFor(bundle, outside!, 'development')).toBeNull()
    expect(precheckUnitFor(bundle, 'no-such-unit', 'development')).toBeNull()
    expect(precheckUnitFor({ ...bundle, schema: 'other' }, 'i2-l06-u1', 'development')).toBeNull()
    expect(precheckUnitFor(null, 'i2-l06-u1', 'development')).toBeNull()
  })
})

describe('precheckScreen — 화면 꼴', () => {
  it('주소가 없으면(지금) null — 들머리 확인이 뜨지 않는다', () => {
    expect(precheckScreen(unit('i2-l06-u1'))).toBeNull()
    expect(precheckScreen(unit('i2-l06-u1'), NO_PRECHECK_MEDIA)).toBeNull()
  })
  it('듣고 고르기는 들을 낱말·정답 위치를 싣지 않는다, 읽고 고르기는 보기 글자를 싣지 않는다', () => {
    const listen = precheckScreen(unit('i2-l06-u1'), media)!
    const json = JSON.stringify(listen)
    expect(json).not.toMatch(/"answer"|"word"|"ipa"/)
    expect(listen.items[0].audio).not.toContain(unit('i2-l06-u1').items[0].word)
    const read = precheckScreen(unit('i2-l07-u1'), media)!
    const first = unit('i2-l07-u1').items[0]
    expect(read.items[0].kind).toBe('read_pick')
    expect(read.items[0].options.every(option => option.text === undefined)).toBe(true)
    expect(read.items[0].text).toBe(first.word)
  })
  it('주소에 보기 낱말이 드러나면 null', () => {
    const u = unit('i2-l06-u1')
    expect(precheckScreen(u, { ...media, itemAudio: (_, n) => `/clips/${u.items[n - 1].word}.mp3` })).toBeNull()
  })
})

describe('gradePrecheck — 서버 판정(첫 응답 다섯)', () => {
  const u: UnitPrecheck = unit('i2-l06-u1')
  const right = u.items.map(item => item.answer)
  it('다섯 모두 맞으면 known, 하나라도 틀리면 아님', () => {
    expect(gradePrecheck(u, right)).toMatchObject({ firstCorrect: 5, known: true })
    const wrong: number[] = [...right]; wrong[4] = (wrong[4] + 1) % 3
    const graded = gradePrecheck(u, wrong)
    expect(graded).toMatchObject({ firstCorrect: 4, known: false })
    expect(graded.answers).toHaveLength(5)
    expect(graded.answers[4]).toEqual({ n: 5, pick: wrong[4], correct: false })
  })
  it('형식이 틀리면 던진다 — 길이·정수·범위', () => {
    expect(() => gradePrecheck(u, right.slice(0, 4))).toThrow()
    expect(() => gradePrecheck(u, [...right, 0])).toThrow()
    expect(() => gradePrecheck(u, [0, 1, 2, 3, 0])).toThrow()
    expect(() => gradePrecheck(u, [0, 1, 2, -1, 0])).toThrow()
    expect(() => gradePrecheck(u, [0, 1, 2, 0.5, 0])).toThrow()
    expect(() => gradePrecheck(u, 'x')).toThrow()
  })
})

describe('loadUnitPrecheck(서버) — 꺼짐이 기본', () => {
  it('플래그가 없으면 null(묶음을 보지 않는다), 켜도 주소가 없으면 null, 주소가 있으면 화면 꼴', async () => {
    const { loadUnitPrecheck } = await import('../unit-precheck-server')
    expect(loadUnitPrecheck('i2-l06-u1', { env: {}, release: 'development', media })).toBeNull()
    expect(loadUnitPrecheck('i2-l06-u1', { env: { PLAY_UNIT_PRECHECK: 'on' }, release: 'development' })).toBeNull()
    expect(loadUnitPrecheck('i2-l06-u1', { env: { PLAY_UNIT_PRECHECK: 'on' }, release: 'production', media })).toBeNull()
    const due = loadUnitPrecheck('i2-l06-u1', { env: { PLAY_UNIT_PRECHECK: 'on' }, release: 'development', media })
    expect(due?.screen.items).toHaveLength(5)
    expect(JSON.stringify(due?.screen)).not.toMatch(/"answer"/)
  })
})
