// apps/web/src/lib/play-factory/__tests__/guide-review.test.ts
import { describe, expect, it } from 'vitest'
import type { PlayGuidePack } from '../guide-pack'
import { SAFETY_CHECKS, SIMILARITY_THRESHOLD, appendGuideReview, guideContentKey, guideContentRevision, inCSample, mergeGuideOnSave, similarityToTeacherNotes } from '../guide-review'

const base: PlayGuidePack = { version: 1, grade: 'B', island: 2, learnKo: '이 책으로 비를 만나요' }
const okSim = { score: 0, ok: true, flagged: [] }
const allChecks = Object.fromEntries(SAFETY_CHECKS.map((k) => [k, true]))

describe('similarityToTeacherNotes', () => {
  it('교사 안내와 겹치는 문장을 잡는다', () => {
    const notes = ['Ask children to observe the clouds in the sky and predict the rain.']
    const r = similarityToTeacherNotes(['Observe the clouds in the sky today.', '비가 와요'], notes)
    expect(r.ok).toBe(false)
    expect(r.flagged).toEqual(['Observe the clouds in the sky today.'])
    expect(r.score).toBeGreaterThanOrEqual(SIMILARITY_THRESHOLD)
  })
  it('새로 쓴 문장은 통과, 교사 안내가 없으면 0', () => {
    expect(similarityToTeacherNotes(['Where is the red ball?'], ['Ask children to observe the clouds.']).ok).toBe(true)
    expect(similarityToTeacherNotes(['anything at all here'], [])).toEqual({ score: 0, ok: true, flagged: [] })
  })
})

describe('mergeGuideOnSave', () => {
  const stored: PlayGuidePack = { ...base, producer: 'p1', contentRevision: 2, reviews: [{ role: 'english', actor: 'r1', at: 't', decision: 'approved', revision: 2 }] }
  it('클라이언트의 producer·reviews 는 버리고, 내용이 같으면 저장된 기록을 지킨다', () => {
    const forged = { ...base, producer: 'evil', reviews: [{ role: 'fact' as const, actor: 'evil', at: 't', decision: 'approved' as const, revision: 9 }], contentRevision: 9 }
    const out = mergeGuideOnSave(stored, forged, 'p2', 3)!
    expect(out.producer).toBe('p1')
    expect(out.contentRevision).toBe(2)
    expect(out.reviews).toEqual(stored.reviews)
  })
  it('내용이 바뀌면 저장한 계정이 제작자, 새 내용 개정(옛 검수는 기록만 남음)', () => {
    const out = mergeGuideOnSave(stored, { ...base, learnKo: '바뀐 줄', producer: 'evil' }, 'p2', 3)!
    expect(out.producer).toBe('p2')
    expect(out.contentRevision).toBe(3)
    expect(out.reviews).toEqual(stored.reviews)
  })
  it('guide 가 없으면 손대지 않는다 · 클라이언트가 빼도 저장된 guide 를 지키지 않고 잃지 않는다', () => {
    expect(mergeGuideOnSave(undefined, undefined, 'p', 1)).toBeUndefined()
    expect(mergeGuideOnSave(stored, undefined, 'p', 3)).toBe(stored)
  })
  it('새 guide 는 저장한 계정이 제작자', () => {
    expect(mergeGuideOnSave(undefined, base, 'p9', 1)).toEqual({ ...base, producer: 'p9', contentRevision: 1 })
  })
  it('내용 키는 키 순서와 기록 칸에 무관', () => {
    expect(guideContentKey({ ...stored })).toBe(guideContentKey({ learnKo: base.learnKo, island: 2, grade: 'B', version: 1 }))
    expect(guideContentRevision({ ...base }, 7)).toBe(7)
  })
})

describe('appendGuideReview', () => {
  const g: PlayGuidePack = { ...base, producer: 'p1', contentRevision: 2 }
  const ctx = (actor: string) => ({ actor, at: '2026-12-14T00:00:00Z', bundleRevision: 4, similarity: okSim })
  it('제작자 자기 검수를 거부한다', () => {
    expect(appendGuideReview(g, { role: 'english', decision: 'approved' }, ctx('p1'))).toEqual({ error: '제작자와 다른 검수자가 필요합니다' })
  })
  it('제작자 기록이 없으면 거부', () => {
    expect('error' in appendGuideReview(base, { role: 'english', decision: 'approved' }, ctx('r1'))).toBe(true)
  })
  it('영어와 사실은 다른 계정 · 검수는 내용 개정에 묶인다', () => {
    const a = appendGuideReview(g, { role: 'english', decision: 'approved', note: ' 좋음 ' }, ctx('r1'))
    if ('error' in a) throw new Error(a.error)
    expect(a.review).toMatchObject({ role: 'english', actor: 'r1', revision: 2, note: '좋음', similarityOk: true })
    expect(appendGuideReview(a.guide, { role: 'fact', decision: 'approved' }, ctx('r1'))).toEqual({ error: '영어 검수와 다른 계정이어야 합니다' })
    expect('guide' in appendGuideReview(a.guide, { role: 'fact', decision: 'approved' }, ctx('r2'))).toBe(true)
  })
  it('말투·안전 승인은 점검표 전부와 위험 없음이 필요', () => {
    expect(appendGuideReview(g, { role: 'tone_safety', decision: 'approved', checklist: { fire: true } }, ctx('r3'))).toEqual({ error: '안전 점검표를 모두 확인해야 승인할 수 있습니다' })
    const hz = { ...g, materialsKo: '가위와 종이' }
    expect('error' in appendGuideReview(hz, { role: 'tone_safety', decision: 'approved', checklist: allChecks }, ctx('r3'))).toBe(true)
    const ok = appendGuideReview(g, { role: 'tone_safety', decision: 'approved', checklist: allChecks }, ctx('r3'))
    if ('error' in ok) throw new Error(ok.error)
    expect(ok.review.safetyChecklist).toBe(true)
  })
  it('수업안 유사도 초과면 승인 불가, 고침 요청은 기록', () => {
    const bad = { ...ctx('r1'), similarity: { score: 0.8, ok: false, flagged: ['x'] } }
    expect('error' in appendGuideReview(g, { role: 'english', decision: 'approved' }, bad)).toBe(true)
    const req = appendGuideReview(g, { role: 'english', decision: 'changes_requested' }, bad)
    if ('error' in req) throw new Error(req.error)
    expect(req.review.similarityOk).toBe(false)
  })
})

describe('inCSample', () => {
  it('책 id 로 정해지고 대략 10%', () => {
    const ids = Array.from({ length: 2000 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)
    expect(inCSample(ids[5])).toBe(inCSample(ids[5]))
    const share = ids.filter((id) => inCSample(id)).length / ids.length
    expect(share).toBeGreaterThan(0.05)
    expect(share).toBeLessThan(0.15)
  })
})
