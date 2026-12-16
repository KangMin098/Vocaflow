// apps/web/src/lib/play-factory/__tests__/guide-review.test.ts
import { describe, expect, it } from 'vitest'
import { guidePublishGate, type PageNotes, type PlayGuidePack } from '../guide-pack'
import { pageNotesSha } from '../dev-release'
import { SAFETY_CHECKS, SIMILARITY_THRESHOLD, appendGuideReview, carryNotesConfirmation, confirmPageNotes, pageNotesKey, stripNotesConfirmation, guideContentKey, guideContentRevision, inCSample, mergeGuideOnSave, similarityToTeacherNotes } from '../guide-review'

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
  it('세탁 차단 — 검수자가 고쳐 제작자가 바뀌어도 원 저자는 검수할 수 없다', () => {
    const edited = mergeGuideOnSave(stored, { ...base, learnKo: '살짝 고침', editors: [] }, 'r1', 3)!
    expect(edited.producer).toBe('r1')
    expect(edited.editors).toEqual(['p1', 'r1'])
    expect(appendGuideReview(edited, { role: 'english', decision: 'approved' }, { actor: 'p1', at: 't', bundleRevision: 3, similarity: okSim })).toHaveProperty('error')
    expect(appendGuideReview(edited, { role: 'english', decision: 'approved' }, { actor: 'r9', at: 't', bundleRevision: 3, similarity: okSim })).toHaveProperty('guide')
    expect(guideContentKey(edited)).toBe(guideContentKey({ ...edited, editors: ['x'] }))
  })
  it('guide 가 없으면 손대지 않는다 · 클라이언트가 빼도 저장된 guide 를 지키지 않고 잃지 않는다', () => {
    expect(mergeGuideOnSave(undefined, undefined, 'p', 1)).toBeUndefined()
    expect(mergeGuideOnSave(stored, undefined, 'p', 3)).toBe(stored)
  })
  it('새 guide 는 저장한 계정이 제작자', () => {
    expect(mergeGuideOnSave(undefined, base, 'p9', 1)).toEqual({ ...base, producer: 'p9', editors: ['p9'], contentRevision: 1 })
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
    expect(appendGuideReview(g, { role: 'english', decision: 'approved' }, ctx('p1'))).toEqual({ error: expect.stringContaining('제작자와 다른 검수자') })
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

describe('쪽 주석 확정(C5)', () => {
  const notes: PageNotes = { page: 3, items: [{ label: 'cat', x: 20, y: 50 }, { label: 'cat', x: 60, y: 50 }], count: 2 }
  const loopG: PlayGuidePack = { ...base, island: 1, loop: { kind: 'find_count', question_en: 'How many cats?', options: [2, 3], evidence_page: 3, check: { method: 'tap_count', answer: 2 }, estimate_scored: false }, page_notes: notes }

  it('서버가 확정자·시각을 적는다(보낸 confirmed_* 는 덮어씀)', () => {
    const forged = { ...loopG, page_notes: { ...notes, confirmed_by: 'forged', confirmed_at: 'x' } }
    const out = confirmPageNotes(forged, { actor: 'admin-1', at: '2026-12-15T00:00:00Z', notesSha: pageNotesSha(notes) })
    expect('guide' in out && out.guide.page_notes).toMatchObject({ confirmed_by: 'admin-1', confirmed_at: '2026-12-15T00:00:00Z', count: 2, confirmed_sha: pageNotesSha(notes) })
  })
  it('AI 확정은 모델·해시를 적고, 모델·해시가 없으면 거부', () => {
    const sha = pageNotesSha(notes)
    const out = confirmPageNotes(loopG, { actor: 'ai:claude', at: 't', notesSha: sha, kind: 'ai_review', model: 'claude-opus-5-5' })
    expect('guide' in out && out.guide.page_notes).toMatchObject({ confirmed_kind: 'ai_review', confirmed_model: 'claude-opus-5-5', confirmed_sha: sha })
    expect(confirmPageNotes(loopG, { actor: 'ai:claude', at: 't', notesSha: sha, kind: 'ai_review' })).toHaveProperty('error')
    expect(confirmPageNotes(loopG, { actor: 'admin-1', at: 't', notesSha: '' })).toHaveProperty('error')
  })
  it('고리 없음·주석 없음·쪽 불일치·좌표 밖·까닭 유형은 거부', () => {
    const at = { actor: 'a', at: 't', notesSha: pageNotesSha(notes) }
    expect(confirmPageNotes({ ...loopG, loop: undefined }, at)).toHaveProperty('error')
    expect(confirmPageNotes({ ...loopG, page_notes: { page: 3, items: [] } }, at)).toHaveProperty('error')
    expect(confirmPageNotes({ ...loopG, page_notes: { ...notes, page: 4 } }, at)).toHaveProperty('error')
    expect(confirmPageNotes({ ...loopG, page_notes: { ...notes, items: [{ label: 'cat', x: 150, y: 50 }] } }, at)).toHaveProperty('error')
    expect(confirmPageNotes({ ...loopG, loop: { ...loopG.loop!, kind: 'why', check: { method: 'rechoose', answer: 2 } } }, at)).toHaveProperty('error')
    expect(confirmPageNotes(loopG, { actor: '', at: 't', notesSha: pageNotesSha(notes) })).toHaveProperty('error')
  })
  it('저장 때 AI 확정의 kind·model·sha 를 함께 잇고, 운영 관문은 사람 확정으로 세지 않는다', () => {
    const sha = pageNotesSha(notes)
    const conf = [{ actor: 'ai:codex', kind: 'ai_review' as const, ai_model: 'gpt-5-codex', at: 't2', verdict: 'confirmed' as const, notes_sha: sha }]
    const stored = { ...loopG, page_notes: { ...notes, confirmed_by: 'ai:claude', confirmed_at: 't1', confirmed_kind: 'ai_review' as const, confirmed_model: 'claude-opus-5-5', confirmed_sha: sha, confirmations: conf } }
    const forged = [{ ...conf[0], actor: 'forged' }]
    const kept = mergeGuideOnSave(stored, { ...loopG, page_notes: { ...notes, confirmed_kind: 'human', confirmations: forged } }, 'p2', 5)!
    expect(kept.page_notes).toMatchObject({ confirmed_by: 'ai:claude', confirmed_kind: 'ai_review', confirmed_model: 'claude-opus-5-5', confirmed_sha: sha })
    expect(kept.page_notes?.confirmations).toEqual(conf) // 클라이언트가 보낸 확인은 버린다
    const gate = guidePublishGate({ guide: kept, revision: 1, rightsOk: true, usageOk: true, wordsOk: true })
    expect(gate.reasons).toContain('ready.page_notes.ai_confirmed_only')
    // 주석을 고치면 첫 확정은 풀리고 확인 기록은 남되(낡은 해시) 클라이언트 것은 여전히 버린다.
    const edited = mergeGuideOnSave(stored, { ...loopG, page_notes: { ...notes, count: 3, confirmations: forged } }, 'p2', 6)!
    expect(edited.page_notes?.confirmed_kind).toBeUndefined()
    expect(edited.page_notes?.confirmations).toEqual(conf)
  })
  it('저장 때 클라이언트 confirmed_* 는 버리고, 같은 주석이면 저장된 확정을 잇는다', () => {
    const stored = { ...loopG, producer: 'p1', contentRevision: 2, page_notes: { ...notes, confirmed_by: 'admin-1', confirmed_at: 't1' } }
    const kept = mergeGuideOnSave(stored, { ...loopG, page_notes: { ...notes, confirmed_by: 'forged', confirmed_at: 'x' } }, 'p2', 5)!
    expect(kept.page_notes).toMatchObject({ confirmed_by: 'admin-1', confirmed_at: 't1' })
    expect(kept.contentRevision).toBe(2) // 확정 기록은 내용이 아니다
    const fresh = mergeGuideOnSave(undefined, { ...loopG, page_notes: { ...notes, confirmed_by: 'forged', confirmed_at: 'x' } }, 'p2', 1)!
    expect(fresh.page_notes?.confirmed_by).toBeUndefined()
  })
  it('주석을 고치면 확정이 풀리고 내용 개정이 오른다', () => {
    const stored = { ...loopG, producer: 'p1', contentRevision: 2, page_notes: { ...notes, confirmed_by: 'admin-1', confirmed_at: 't1' } }
    for (const edited of [{ ...notes, count: 3 }, { ...notes, items: [...notes.items, { label: 'cat', x: 90, y: 10 }] }, { ...notes, items: [{ ...notes.items[0], x: 25 }, notes.items[1]] }, { ...notes, order: ['cat'] }]) {
      const out = mergeGuideOnSave(stored, { ...loopG, page_notes: { ...edited, confirmed_by: 'admin-1', confirmed_at: 't1' } }, 'p2', 6)!
      expect(out.page_notes?.confirmed_by).toBeUndefined()
      expect(out.page_notes?.confirmed_at).toBeUndefined()
      expect(out.contentRevision).toBe(6)
    }
  })
  it('carryNotesConfirmation · pageNotesKey 는 확정 기록·키 순서와 무관', () => {
    expect(pageNotesKey({ ...notes, confirmed_by: 'a', confirmed_at: 't' })).toBe(pageNotesKey({ count: 2, items: notes.items, page: 3 }))
    expect(carryNotesConfirmation({ ...notes, confirmed_by: 'a', confirmed_at: 't' }, undefined)).toBeUndefined()
    expect(stripNotesConfirmation({ ...notes, confirmed_by: 'a', confirmed_at: 't' })).toEqual(notes)
  })
})
