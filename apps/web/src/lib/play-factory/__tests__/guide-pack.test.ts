// apps/web/src/lib/play-factory/__tests__/guide-pack.test.ts
import { describe, expect, it } from 'vitest'
import { bannedPhrases, canReview, feedbackStatus, guardianToGuideView, guidePublishGate, guideReadiness, linkHazards, type GuideMoment, type PlayGuidePack } from '../guide-pack'

const moment = (pick: boolean): GuideMoment => ({
  parentKo: '이 고양이는 무엇을 할까?', parentTipKo: '틀리게 골라도 고쳐 주지 마세요.', en: 'I can see the cat.', pipKo: '고양이가 뭘 할까?',
  ...(pick ? {} : { answer: { kind: 'did_it' as const } }),
  laterLineKo: '○○는 처음에 [그림 A]라고 생각했어요', replies: ['멋져!', '잘 찾았어!', '고마워!'],
})
const full = (over: Partial<PlayGuidePack> = {}): PlayGuidePack => ({
  version: 1, grade: 'B', island: 3, learnKo: '이 책으로 세는 법을 만나요', producer: 'p1',
  loop: { kind: 'find_count', question_en: 'How many cats?', options: [3, 5, 7], evidence_page: 4, check: { method: 'tap_count', answer: 5 }, estimate_scored: false },
  page_notes: { page: 4, items: [1, 2, 3, 4, 5].map((i) => ({ label: 'cat', x: i * 10, y: 50 })), count: 5, confirmed_by: 'p2', confirmed_at: 't' },
  linkKind: 'find', moments: { open: moment(true), point: moment(true), link: moment(false) },
  voice: { open: 'a', point: 'b', link: 'c', pipOpen: 'd', pipPoint: 'e', pipLink: 'f' },
  reviews: [
    { role: 'english', actor: 'r1', at: 't', decision: 'approved', revision: 2, similarityOk: true },
    { role: 'tone_safety', actor: 'r2', at: 't', decision: 'approved', revision: 2, safetyChecklist: true },
  ],
  ...over,
})
const gate = (g: PlayGuidePack | undefined, extra = {}) => guidePublishGate({ guide: g, revision: 2, pageCount: 8, rightsOk: true, usageOk: true, wordsOk: true, ...extra })

describe('guideReadiness', () => {
  it('passes a complete B pack with all three variants', () => {
    const r = guideReadiness(full(), { pageCount: 8 })
    expect(r.missing).toEqual([])
    expect(r.variants).toEqual({ parentEn: true, parentKo: true, pip: true, later: true })
  })
  it('fails the pip variant when a pip line or its voice is missing', () => {
    const g = full({ voice: { open: 'a', point: 'b', link: 'c', pipOpen: 'd', pipPoint: 'e' } })
    const r = guideReadiness(g)
    expect(r.ok).toBe(false)
    expect(r.variants.pip).toBe(false)
  })
  it('needs the evidence page inside the book', () => {
    expect(guideReadiness(full(), { pageCount: 3 }).missing).toContain('loop.evidence_page')
  })
  it('C only needs learnKo', () => {
    expect(guideReadiness({ version: 1, grade: 'C', island: 2, learnKo: 'x' }).ok).toBe(true)
  })
  it('A from island 4 requires a misconception', () => {
    expect(guideReadiness(full({ grade: 'A', island: 4 })).missing).toContain('misconception')
  })
})

describe('guidePublishGate', () => {
  it('passes a complete reviewed B pack', () => expect(gate(full())).toMatchObject({ ok: true, reasons: [] }))
  it('blocks self review and english = fact', () => {
    const g = full({ hasFacts: true, reviews: [
      { role: 'english', actor: 'p1', at: 't', decision: 'approved', revision: 2, similarityOk: true },
      { role: 'fact', actor: 'r1', at: 't', decision: 'approved', revision: 2 },
      { role: 'english', actor: 'r1', at: 't', decision: 'approved', revision: 2 },
      { role: 'tone_safety', actor: 'r2', at: 't', decision: 'approved', revision: 2, safetyChecklist: true },
    ] })
    const r = gate(g)
    expect(r.reasons).toEqual(expect.arrayContaining(['self_review.english', 'english_equals_fact']))
  })
  it('ignores reviews of an older revision', () => expect(gate(full(), { revision: 3 }).reasons).toContain('review.english'))
  it('blocks hazards in the link moment', () => {
    const g = full({ linkKind: 'together', materialsKo: '촛불과 성냥' })
    expect(gate(g).reasons).toContain('hazard.hazard_word')
    expect(linkHazards(full({ hazards: ['knife'] }))).toContain('knife')
  })
  it('blocks banned phrases', () => {
    expect(bannedPhrases('국내 최초의 책')).not.toEqual([])
    const g = full({ learnKo: '사고력이 올라요' })
    expect(gate(g).reasons).toContain('banned_phrase')
  })
  it('requires fact review for A', () => expect(gate(full({ grade: 'A', island: 2 })).reasons).toContain('review.fact'))
  it('rejects a missing guide or rights', () => {
    expect(gate(undefined).ok).toBe(false)
    expect(gate(full(), { rightsOk: false }).reasons).toContain('rights')
  })
  it('v2 loop: blocks free per-moment questions, island too low, unconfirmed or mismatched notes', () => {
    const g = full()
    expect(guideReadiness({ ...g, moments: { ...g.moments, open: { ...g.moments!.open!, answer: { kind: 'pick', pictures: [1, 2] } } } }).missing).toContain('moments.open.free_question')
    expect(guideReadiness({ ...g, island: 2, loop: { ...g.loop!, kind: 'compare_order', check: { method: 'side_by_side', answer: 'cat' } } }).missing).toContain('loop.island_too_low')
    expect(guideReadiness({ ...g, page_notes: { ...g.page_notes!, confirmed_by: undefined } }).missing).toContain('page_notes.unconfirmed')
    expect(guideReadiness({ ...g, loop: { ...g.loop!, check: { method: 'tap_count', answer: 6 } } }).missing).toContain('page_notes.count_mismatch')
    expect(guideReadiness({ ...g, loop: undefined }).missing).toContain('loop')
    expect(guideReadiness({ ...g, linkKind: 'draw' }).missing).toContain('loop.link_kind')
  })
  it('warns when counting evidence is the first page', () => {
    const g = full({ loop: { kind: 'find_count', question_en: 'How many cats?', options: [3, 5], evidence_page: 0, check: { method: 'tap_count', answer: 5 }, estimate_scored: false } })
    expect(gate({ ...g, page_notes: { ...g.page_notes!, page: 0 } }).warnings).toContain('loop.evidence_on_first_page')
  })
})

describe('island English gate (islands 1~3)', () => {
  const withEn = (island: number, q: string, en: string) => full({ island, loop: { ...full().loop!, question_en: q }, moments: { open: { ...moment(true), en }, point: moment(true), link: moment(false) } })
  it('blocks words outside the island and outside the book text', () => {
    const r = gate(withEn(1, "Let's count the cats.", 'How many cats?'))
    expect(r.reasons).toEqual(expect.arrayContaining(["english_outside_island:let's", 'english_outside_island:count']))
    expect(r.reasons.some((x) => x.startsWith('ready.english_outside_island'))).toBe(false)
    expect(guideReadiness(withEn(1, "Let's count the cats.", 'How many cats?')).missing).toContain('english_outside_island:count')
  })
  it('book page words pass with a story_word_unverified warning', () => {
    const g = withEn(1, 'How many legs?', 'Where is the meerkat?')
    const r = gate(g, { bookWords: ['Spider has eight legs.', 'We sleep in a heap, meerkat.'] })
    expect(r.reasons.filter((x) => x.startsWith('english_outside_island'))).toEqual([])
    expect(r.warnings).toEqual(expect.arrayContaining(['story_word_unverified:legs', 'story_word_unverified:meerkat']))
    expect(gate(g).reasons).toContain('english_outside_island:legs')
  })
  it('allows island 2·3 words and skips island 4+', () => {
    expect(gate(withEn(2, 'Same or different?', 'Which is next?')).reasons.join()).not.toContain('english_outside_island')
    expect(gate(withEn(2, 'Which is long?', 'How many?')).reasons).toContain('english_outside_island:long')
    expect(gate(withEn(3, 'Which is long?', 'Which is first?')).reasons.join()).not.toContain('english_outside_island')
    expect(guideReadiness(withEn(4, 'Why did the ice melt?', 'Let us try.')).missing.join()).not.toContain('english_outside_island')
  })
})

describe('reviews, guardian, feedback', () => {
  it('canReview enforces separation', () => {
    const g = full()
    expect(canReview(g, 'p1', 'english', 2)).toMatch(/제작자/)
    expect(canReview(g, 'r1', 'fact', 2)).toMatch(/영어/)
    expect(canReview(g, 'r3', 'fact', 2)).toBeNull()
  })
  it('maps old guardian without changing it', () => {
    const old = { talkKo: 'a', answerEn: 'b', missionKo: 'c' }
    expect(guardianToGuideView(old).point).toEqual({ parentKo: 'a', en: 'b' })
    expect(old).toEqual({ talkKo: 'a', answerEn: 'b', missionKo: 'c' })
  })
  it('reports unmeasured / too few / skewed', () => {
    expect(feedbackStatus(undefined)).toBe('unmeasured')
    const base = { bookId: 'x', leadShare: { parent: 0, pip: 1, later: 0 }, pointChangedShare: 0, linkDidItShare: 0, parentReplyShare: 0, finishedShare: 1, prelearnedFirstCorrect: 1 }
    expect(feedbackStatus({ ...base, children: 5, openChoiceShare: {} })).toBe('too_few')
    expect(feedbackStatus({ ...base, children: 30, openChoiceShare: { '1': 0.95 } })).toBe('skewed')
  })
})
