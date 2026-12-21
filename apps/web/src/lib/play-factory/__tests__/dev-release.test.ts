// apps/web/src/lib/play-factory/__tests__/dev-release.test.ts
import { describe, expect, it } from 'vitest'
import { guidePublishGate, type GuideMoment, type GuideReview, type PlayGuidePack } from '../guide-pack'
import { bundleRelease, currentReleaseEnv, devReleaseGate, isReadableRelease, modelFamily, pageNotesSha } from '../dev-release'

const moment = (pick: boolean): GuideMoment => ({
  parentKo: '이 고양이는 무엇을 할까?', parentTipKo: '틀리게 골라도 고쳐 주지 마세요.', en: 'I can see the cat.', pipKo: '고양이가 뭘 할까?',
  ...(pick ? {} : { answer: { kind: 'did_it' as const } }),
  laterLineKo: '○○는 처음에 [그림 A]라고 생각했어요', replies: ['멋져!', '잘 찾았어!', '고마워!'],
})
const ai = (role: GuideReview['role'], actor: string, over: Partial<GuideReview> = {}): GuideReview => ({
  role, actor, at: 't', decision: 'approved', revision: 2, reviewer_kind: 'ai_review', ai_model: 'm',
  ...(role === 'english' ? { similarityOk: true } : {}), ...(role === 'tone_safety' ? { safetyChecklist: true } : {}), ...over,
})
const aiReviews = () => [ai('english', 'ai-en'), ai('fact', 'ai-fact'), ai('tone_safety', 'ai-tone')]
const NOTES_BODY = { page: 4, items: [1, 2, 3, 4, 5].map((i) => ({ label: 'cat', x: i * 10, y: 50 })), count: 5 }
const NOTES_SHA = pageNotesSha(NOTES_BODY)
const pack = (over: Partial<PlayGuidePack> = {}): PlayGuidePack => ({
  version: 1, grade: 'B', island: 3, learnKo: '이 책으로 세는 법을 만나요', producer: 'p1',
  loop: { kind: 'find_count', question_en: 'How many cats?', options: [3, 5, 7], evidence_page: 4, check: { method: 'tap_count', answer: 5 }, estimate_scored: false },
  page_notes: { ...NOTES_BODY, confirmed_by: 'ai-notes', confirmed_at: 't', confirmed_kind: 'ai_review', confirmed_model: 'claude-opus', confirmed_sha: NOTES_SHA, confirmations: [{ actor: 'ai:codex:notes', kind: 'ai_review', ai_model: 'codex', at: 't', verdict: 'confirmed', notes_sha: NOTES_SHA }] },
  linkKind: 'find', moments: { open: { ...moment(true), en: 'How many cats?' }, point: { ...moment(true), parentKo: '4쪽 고양이를 세어 보자.', en: 'How many cats here?' }, link: moment(false) },
  voice: { open: 'a', point: 'b', link: 'c', pipOpen: 'd', pipPoint: 'e', pipLink: 'f' },
  reviews: aiReviews(),
  ...over,
})
const base = { revision: 2, pageCount: 8, rightsOk: true, usageOk: true, wordsOk: true }
const clips = ['a', 'b', 'c']
const dev = (g: PlayGuidePack | undefined, extra = {}) => devReleaseGate({ guide: g, ...base, requiredClipIds: clips, availableClipIds: clips, ...extra })

describe('production gate unchanged', () => {
  it('AI-only reviews and AI-confirmed notes still fail the prod gate', () => {
    const r = guidePublishGate({ guide: pack(), ...base })
    expect(r.ok).toBe(false)
    expect(r.reasons).toEqual(expect.arrayContaining(['review.english', 'review.tone_safety', 'review.similarity', 'ready.page_notes.ai_confirmed_only']))
  })
})

describe('two independent AI note confirmers', () => {
  const notes = pack().page_notes!
  it('blocks dev release with only one AI confirmer', () => expect(dev(pack({ page_notes: { ...notes, confirmations: [] } })).reasons).toContain('dev.page_notes.second_ai_missing'))
  it('does not count the same actor twice', () => expect(dev(pack({ page_notes: { ...notes, confirmations: [{ actor: 'ai-notes', kind: 'ai_review', ai_model: 'gpt-5', at: 't', verdict: 'confirmed', notes_sha: NOTES_SHA }] } })).reasons).toContain('dev.page_notes.second_ai_missing'))
  it('needs ai_model on the second confirmer', () => expect(dev(pack({ page_notes: { ...notes, confirmations: [{ actor: 'ai:codex:notes', kind: 'ai_review', at: 't', verdict: 'confirmed', notes_sha: NOTES_SHA }] } })).reasons).toContain('dev.page_notes.second_ai_missing'))
  it('blocks on a rejecting AI confirmer', () => expect(dev(pack({ page_notes: { ...notes, confirmations: [...notes.confirmations!, { actor: 'ai:x', kind: 'ai_review', ai_model: 'x', at: 't', verdict: 'rejected', notes_sha: NOTES_SHA }] } })).reasons).toContain('dev.page_notes.ai_rejected'))
  it('needs a different model family on the second confirmer', () => {
    const r = dev(pack({ page_notes: { ...notes, confirmations: [{ actor: 'ai:claude-subagent:notes', kind: 'ai_review', ai_model: 'claude-sonnet', at: 't', verdict: 'confirmed', notes_sha: NOTES_SHA }] } }))
    expect(r.reasons).toContain('dev.page_notes.second_ai_missing')
  })
  it('falls back to the first confirmer actor for its family', () => {
    expect(dev(pack({ page_notes: { ...notes, confirmed_model: undefined, confirmed_by: 'ai:claude-subagent:notes' } })).ok).toBe(true)
    expect(dev(pack({ page_notes: { ...notes, confirmed_model: undefined, confirmed_by: 'ai:codex:first' } })).reasons).toContain('dev.page_notes.second_ai_missing')
  })
  it('ignores confirmations without or with a stale notes hash', () => {
    const c = notes.confirmations![0]!
    expect(dev(pack({ page_notes: { ...notes, confirmations: [{ ...c, notes_sha: undefined }] } })).reasons).toContain('dev.page_notes.second_ai_missing')
    expect(dev(pack({ page_notes: { ...notes, confirmations: [{ ...c, notes_sha: 'old' }] } })).reasons).toContain('dev.page_notes.second_ai_missing')
  })
  it('blocks when the first confirmation is stale (notes edited or no hash)', () => {
    expect(dev(pack({ page_notes: { ...notes, confirmed_sha: undefined } })).reasons).toContain('dev.page_notes.first_stale')
    const edited = { ...notes, items: notes.items.map((i, k) => (k === 0 ? { ...i, x: 11 } : i)) }
    expect(dev(pack({ page_notes: edited })).reasons).toEqual(expect.arrayContaining(['dev.page_notes.first_stale', 'dev.page_notes.second_ai_missing']))
  })
  it('a rejection on older or unhashed notes does not block', () => {
    const rej = { actor: 'ai:x', kind: 'ai_review' as const, ai_model: 'gemini', at: 't', verdict: 'rejected' as const }
    expect(dev(pack({ page_notes: { ...notes, confirmations: [...notes.confirmations!, { ...rej, notes_sha: 'old' }] } })).ok).toBe(true)
    expect(dev(pack({ page_notes: { ...notes, confirmations: [...notes.confirmations!, rej] } })).ok).toBe(true)
  })
  it('notes hash ignores key order and confirmation records', () => {
    expect(pageNotesSha({ count: 5, items: NOTES_BODY.items, page: 4 })).toBe(NOTES_SHA)
    expect(pageNotesSha(notes)).toBe(NOTES_SHA)
  })
  it('model families', () => {
    expect(modelFamily('claude-opus-4-1')).toBe('claude')
    expect(modelFamily('gpt-5-codex')).toBe('openai')
    expect(modelFamily('codex')).toBe('openai')
    expect(modelFamily('o3')).toBe('openai')
    expect(modelFamily('gemini-2.5')).toBe('google')
    expect(modelFamily(undefined)).toBe('')
  })
  it('production gate still blocks two AI confirmers (human required)', () => {
    const r = guidePublishGate({ guide: pack(), ...base })
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('ready.page_notes.ai_confirmed_only')
  })
})

describe('Korean pip voice', () => {
  const noKo = () => pack({ voice: { open: 'a', point: 'b', link: 'c' } })
  it('is a warning for dev release', () => {
    const r = dev(noKo())
    expect(r.ok).toBe(true)
    expect(r.warnings).toEqual(expect.arrayContaining(['ready.voice.pipOpen', 'ready.variant.pip']))
  })
  it('still blocks the production gate', () => expect(guidePublishGate({ guide: noKo(), ...base }).reasons).toEqual(expect.arrayContaining(['ready.voice.pipOpen', 'ready.variant.pip'])))
})

describe('devReleaseGate', () => {
  it('passes with AI notes + three distinct AI reviews + audio', () => expect(dev(pack())).toMatchObject({ ok: true, reasons: [] }))
  it('fails without a guide', () => expect(dev(undefined).reasons).toEqual(['guide']))
  it('보완 1·2: 또렷한 벌이 모든 문장에 · 개발 쓰임 판정 — 주면 막고, 안 주면 옛 판정 그대로', () => {
    expect(dev(pack(), { narration: { sentences: 3, clearDone: 3, storyDone: 0 }, usageDevOk: true })).toMatchObject({ ok: true, reasons: [] })
    expect(dev(pack(), { narration: { sentences: 3, clearDone: 2, storyDone: 3 } }).reasons).toContain('dev.narration.clear_all')
    expect(dev(pack(), { narration: null }).reasons).toContain('dev.narration.clear_all')
    expect(dev(pack(), { usageDevOk: false }).reasons).toContain('dev.usage.unjudged')
    // 운영 관문은 바뀌지 않는다 — guidePublishGate 는 이 입력을 보지 않는다
    expect(guidePublishGate({ guide: pack(), ...base }).reasons).toEqual(guidePublishGate({ guide: pack(), ...base, narration: null, usageDevOk: false } as never).reasons)
  })
  it('needs each AI role', () => {
    const r = dev(pack({ reviews: [ai('english', 'ai-en'), ai('tone_safety', 'ai-tone')] }))
    expect(r.ok).toBe(false)
    expect(r.reasons).toContain('dev.ai_review.fact')
  })
  it('does not count human reviews as AI reviews', () => {
    const r = dev(pack({ reviews: [ai('english', 'ai-en'), ai('tone_safety', 'ai-tone'), { role: 'fact', actor: 'h1', at: 't', decision: 'approved', revision: 2 }] }))
    expect(r.reasons).toContain('dev.ai_review.fact')
  })
  it('needs mutually different AI actors', () => {
    const r = dev(pack({ reviews: [ai('english', 'x'), ai('fact', 'x'), ai('tone_safety', 'ai-tone')] }))
    expect(r.reasons).toEqual(expect.arrayContaining(['dev.ai_review.same_actor', 'english_equals_fact']))
  })
  it('needs the ai_model record', () => expect(dev(pack({ reviews: [ai('english', 'ai-en', { ai_model: undefined }), ai('fact', 'ai-fact'), ai('tone_safety', 'ai-tone')] })).reasons).toContain('dev.ai_model.english'))
  it('ignores AI reviews of an older revision', () => expect(dev(pack(), { revision: 3 }).reasons).toContain('dev.ai_review.english'))
  it('needs AI-confirmed page notes', () => {
    const p = pack()
    const r = dev(pack({ page_notes: { ...p.page_notes!, confirmed_by: undefined, confirmed_kind: undefined } }))
    expect(r.reasons).toEqual(expect.arrayContaining(['dev.page_notes.ai_unconfirmed', 'ready.page_notes.unconfirmed']))
  })
  it('still checks the answer against AI notes', () => {
    const p = pack()
    expect(dev(pack({ page_notes: { ...p.page_notes!, items: p.page_notes!.items.slice(0, 4), count: 4 } })).reasons).toContain('ready.page_notes.count_mismatch')
  })
  it('needs every required clip', () => expect(dev(pack(), { availableClipIds: ['a', 'b'] }).reasons).toEqual(['dev.audio.c']))
  it('keeps non-human prod conditions (rights, self review, hazards)', () => {
    expect(dev(pack(), { rightsOk: false }).reasons).toContain('rights')
    expect(dev(pack({ producer: 'ai-en' })).reasons).toContain('self_review.english')
  })
  it('keeps the safety checklist and similarity requirement', () => {
    const r = dev(pack({ reviews: [ai('english', 'ai-en', { similarityOk: false }), ai('fact', 'ai-fact'), ai('tone_safety', 'ai-tone', { safetyChecklist: false })] }))
    expect(r.reasons).toEqual(expect.arrayContaining(['review.similarity', 'review.tone_safety']))
  })
})

describe('release reading', () => {
  it('bundleRelease defaults to prod', () => {
    expect(bundleRelease({})).toBe('prod')
    expect(bundleRelease(null)).toBe('prod')
    expect(bundleRelease({ release: 'weird' })).toBe('prod')
    expect(bundleRelease({ release: 'dev' })).toBe('dev')
  })
  it('dev only readable in development', () => {
    expect(isReadableRelease('dev', 'development')).toBe(true)
    expect(isReadableRelease('dev', 'production')).toBe(false)
    expect(isReadableRelease('dev', 'test')).toBe(false)
  })
  it('prod readable everywhere', () => {
    for (const env of ['development', 'test', 'production'] as const) expect(isReadableRelease('prod', env)).toBe(true)
  })
  it('env wrapper maps unknown to production', () => {
    expect(currentReleaseEnv('development')).toBe('development')
    expect(currentReleaseEnv(undefined)).toBe('production')
    expect(currentReleaseEnv('staging')).toBe('production')
  })
})
