// apps/web/src/lib/play-factory/__tests__/review-focus.test.ts
import { describe, expect, it } from 'vitest'
import type { GuideReview, PlayGuidePack } from '../guide-pack'
import { aiFlaggedReviews, clipsToListen, namesIn, notesConfirmState, restReviews, voiceClipCount } from '../review-focus'

const base: PlayGuidePack = { version: 1, grade: 'B', island: 2, learnKo: '비' }
const rv = (p: Partial<GuideReview>): GuideReview => ({ role: 'english', actor: 'a', at: '2026-12-01T00:00:00Z', decision: 'approved', revision: 3, ...p })

describe('aiFlaggedReviews', () => {
  const g: PlayGuidePack = { ...base, reviews: [
    rv({ reviewer_kind: 'ai_review', role: 'tone_safety', decision: 'changes_requested', note: '말투' }),
    rv({ reviewer_kind: 'ai_review', role: 'english' }), // 메모 없는 AI 승인 — 짚지 않음
    rv({ role: 'fact', decision: 'changes_requested', note: '사람' }), // 사람 검수 — 짚지 않음
    rv({ reviewer_kind: 'ai_review', role: 'fact', note: '  확인 ', revision: 2 }),
    rv({ reviewer_kind: 'ai_review', role: 'english', changed: ['moments.open.en'] }),
  ] }
  it('AI 검수 중 승인이 아니거나 메모·고칠 칸이 있는 것만, 현재 개정·역할 순', () => {
    const f = aiFlaggedReviews(g, 3)
    expect(f.map((x) => [x.role, x.current])).toEqual([['english', true], ['tone_safety', true], ['fact', false]])
    expect(f[2].note).toBe('확인')
    expect(f[0].changed).toEqual(['moments.open.en'])
  })
  it('나머지는 접어 둘 기록', () => {
    expect(restReviews(g)).toHaveLength(2)
    expect(aiFlaggedReviews(base, 1)).toEqual([])
  })
})

describe('clipsToListen', () => {
  it('핍 대사·정말일까·이름 든 문장만 듣는다', () => {
    const m = (en: string) => ({ parentKo: '', parentTipKo: '', en, pipKo: `핍 ${en}` })
    const g: PlayGuidePack = { ...base,
      moments: { open: m('Where is the cat?'), point: m('Look, Tom has a hat.'), link: m('I can do it.') },
      misconception: { childEn: 'Is the sun small?', parentKo: '', evidencePages: [1] },
      voice: { open: 'c1', point: 'c2', link: 'c3', pipOpen: 'p1', pipPoint: 'p2', pipLink: 'p3', misconception: 'mc' } }
    const c = clipsToListen(g)
    expect(c.map((x) => [x.key, x.reason])).toEqual([['pipOpen', 'staged'], ['point', 'name'], ['pipPoint', 'staged'], ['pipLink', 'staged'], ['misconception', 'staged']])
    expect(voiceClipCount(g)).toBe(7)
  })
  it('클립 없으면 비어 있다', () => {
    expect(clipsToListen(base)).toEqual([])
  })
  it('namesIn — 첫 낱말·I 제외', () => {
    expect(namesIn('Tom and I see Mia and Tom.')).toEqual(['Mia', 'Tom'])
  })
})

describe('notesConfirmState', () => {
  const n = { page: 1, items: [{ label: 'a', x: 1, y: 1 }, { label: 'b', x: 2, y: 2 }] }
  it('미확정이면 모두 확정 가능', () => {
    expect(notesConfirmState(n, true)).toMatchObject({ pointCount: 2, canConfirmAll: true, confirmed: false })
  })
  it('AI 확정만이면 사람 확정 가능, 사람 확정이면 불가', () => {
    expect(notesConfirmState({ ...n, confirmed_by: 'x', confirmed_at: 't', confirmed_kind: 'ai_review' }, true)).toMatchObject({ aiOnly: true, confirmed: false, canConfirmAll: true })
    expect(notesConfirmState({ ...n, confirmed_by: 'x', confirmed_at: 't' }, true)).toMatchObject({ confirmed: true, canConfirmAll: false })
  })
  it('필요 없거나 점이 없으면 불가', () => {
    expect(notesConfirmState(n, false).canConfirmAll).toBe(false)
    expect(notesConfirmState(undefined, true).canConfirmAll).toBe(false)
  })
})
