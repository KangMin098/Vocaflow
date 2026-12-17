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
  linkKind: 'find', moments: { open: { ...moment(true), en: 'How many cats?' }, point: { ...moment(true), parentKo: '4쪽 고양이를 세어 보자.', en: 'How many cats here?' }, link: moment(false) },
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
  it('treats missing Korean (pip) voices as warnings — pip shows as text', () => {
    const g = full({ voice: { open: 'a', point: 'b', link: 'c' } })
    const r = guideReadiness(g, { pageCount: 8 })
    expect(r.ok).toBe(true)
    expect(r.missing).toEqual([])
    expect(r.variants.pip).toBe(false)
    expect(r.warnings).toEqual(expect.arrayContaining(['voice.pipOpen', 'voice.pipPoint', 'voice.pipLink', 'variant.pip']))
  })
  it('still requires English voices', () => {
    const r = guideReadiness(full({ voice: { open: 'a', point: 'b', pipOpen: 'd', pipPoint: 'e', pipLink: 'f' } }), { pageCount: 8 })
    expect(r.ok).toBe(false)
    expect(r.missing).toEqual(expect.arrayContaining(['voice.link', 'variant.parentKo']))
  })
  it('fails the pip variant when a pip line is missing', () => {
    const g = full()
    g.moments!.open = { ...g.moments!.open!, pipKo: '' }
    const r = guideReadiness(g)
    expect(r.ok).toBe(false)
    expect(r.missing).toContain('variant.pip')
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
  it('still blocks publishing without Korean voices', () => {
    const r = gate(full({ voice: { open: 'a', point: 'b', link: 'c' } }))
    expect(r.ok).toBe(false)
    expect(r.reasons).toEqual(expect.arrayContaining(['ready.voice.pipOpen', 'ready.variant.pip']))
    expect(r.warnings).not.toContain('voice.pipOpen')
  })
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

describe('loop coherence (2판 C2-2 · 독립 검토 V2-1)', () => {
  const coherent = () => full({ moments: {
    open: { ...moment(true), en: 'How many cats?' },
    point: { ...moment(true), parentKo: '4쪽에서 고양이를 눌러 세어 보자.', en: 'How many cats here?' },
    link: moment(false),
  } })
  it('passes when open = loop question and point checks the same thing on the evidence page', () => {
    expect(guideReadiness(coherent()).missing.filter((m) => m.startsWith('coherence'))).toEqual([])
  })
  it('blocks moments that ask different things', () => {
    const g = coherent()
    const bad = { ...g, moments: { ...g.moments!, open: { ...g.moments!.open!, en: 'Where is the dog?' }, point: { ...g.moments!.point!, en: 'Is the bird red?' } } }
    expect(gate(bad).reasons).toEqual(expect.arrayContaining(['ready.coherence.open_not_loop', 'ready.coherence.point_not_loop']))
  })
  it('accepts displayed page 5 for illustration index 4 but never a suffix of page 14', () => {
    const g = coherent()
    const issues = (parentKo: string) => guideReadiness({ ...g, moments: { ...g.moments!, point: { ...g.moments!.point!, parentKo } } }).missing
    expect(issues('5쪽 고양이를 세어 보자.')).not.toContain('coherence.point_page')
    expect(issues('14쪽 고양이를 세어 보자.')).toContain('coherence.point_page')
  })
  it('blocks a point that does not name the evidence page, an answer outside options, and a leftover v1 question', () => {
    const g = coherent()
    expect(guideReadiness({ ...g, moments: { ...g.moments!, point: { ...g.moments!.point!, parentKo: '고양이를 세어 보자.' } } }).missing).toContain('coherence.point_page')
    expect(guideReadiness({ ...g, loop: { ...g.loop!, options: [1, 2] } }).missing).toContain('coherence.answer_not_in_options')
    expect(guideReadiness({ ...g, question: { promptKo: 'x', pictures: [1, 2], answer: 1, evidencePages: [] } }).missing).toContain('coherence.legacy_question')
  })
  it('sort options must be note labels or same/different', () => {
    const g = full({ island: 2, linkKind: 'find', loop: { kind: 'sort_pattern', question_en: 'Same or different?', options: ['cone', 'cube'], evidence_page: 4, check: { method: 'drag_group', answer: 'point' }, estimate_scored: false },
      page_notes: { page: 4, items: [{ label: 'cone', x: 1, y: 1, group: 'point' }, { label: 'cube', x: 2, y: 2, group: 'flat' }], confirmed_by: 'p2', confirmed_at: 't' } })
    expect(guideReadiness(g).missing).not.toContain('coherence.options_not_in_notes')
    expect(guideReadiness({ ...g, loop: { ...g.loop!, options: ['dog', 'cube'] } }).missing).toContain('coherence.options_not_in_notes')
    expect(guideReadiness({ ...g, loop: { ...g.loop!, options: ['same', 'different'] } }).missing).not.toContain('coherence.options_not_in_notes')
  })
  it('count must equal the number of marked items', () => {
    const g = coherent()
    expect(guideReadiness({ ...g, page_notes: { ...g.page_notes!, count: 6 }, loop: { ...g.loop!, options: [5, 6], check: { method: 'tap_count', answer: 6 } } }).missing).toContain('page_notes.count_items')
  })
})

describe('safety and wording (독립 검토 V1-5 · V2-3)', () => {
  it('scans link tips and replies, more hazard words, and every grade', () => {
    const g = full()
    expect(linkHazards({ ...g, moments: { ...g.moments!, link: { ...g.moments!.link!, parentTipKo: '칼로 잘라 주세요' } } })).toContain('hazard_word')
    expect(linkHazards({ ...g, moments: { ...g.moments!, link: { ...g.moments!.link!, replies: ['바늘', 'a', 'b'] } } })).toContain('hazard_word')
    expect(linkHazards({ ...g, materialsKo: 'beads and a lighter' })).toContain('hazard_word')
    expect(linkHazards({ ...g, materialsKo: '이불 위에서, 불편하지 않게' })).not.toContain('hazard_word')
    expect(linkHazards({ ...g, materialsKo: '불을 켜요' })).toContain('hazard_word')
    expect(gate({ version: 1, grade: 'C', island: 2, learnKo: 'x', materialsKo: '칼' }).reasons).toContain('hazard.hazard_word')
  })
  it('blocks a missing producer or unknown page count, cord without a neck tip, and stem tricks', () => {
    expect(gate(full({ producer: undefined })).reasons).toContain('producer')
    expect(gate(full(), { pageCount: undefined }).reasons).toContain('page_count_unknown')
    const g = full({ linkKind: 'together', materialsKo: '끈 한 줄' })
    expect(linkHazards(g)).toContain('cord_without_neck_tip')
    expect(linkHazards({ ...g, moments: { ...g.moments!, link: { ...g.moments!.link!, parentTipKo: '끈은 목에 감지 마세요' } } })).not.toContain('cord_without_neck_tip')
    expect(gate(full({ island: 1, loop: { ...full().loop!, question_en: 'How many ises?' } })).reasons).toContain('english_outside_island:ises')
  })
  it('catches more banned phrases', () => {
    for (const t of ['사고력이 쑥쑥', '두뇌 발달', '창의력이 향상', '틀렸어']) expect(bannedPhrases(t)).not.toEqual([])
  })
  it('checks misconception English on islands 1~3', () => {
    const g = full({ island: 1, misconception: { childEn: 'Dolphins swim fast?', parentKo: 'x', evidencePages: [1] } })
    expect(gate(g).reasons).toContain('english_outside_island:dolphins')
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
  it('story-word gate: gated book words pass, ungated book words block, non-book words block', () => {
    const g = withEn(1, 'How many legs?', 'Where is the meerkat?')
    const bookWords = ['Spider has eight legs.', 'We sleep in a heap, meerkat.']
    const r = gate(g, { bookWords })
    expect(r.reasons).toEqual(expect.arrayContaining(['story_word_ungated:legs', 'story_word_ungated:meerkat']))
    expect(r.warnings ?? []).not.toEqual(expect.arrayContaining([expect.stringMatching(/^story_word_unverified/)]))
    const ok = gate(g, { bookWords, storyWords: ['leg', 'meerkat'] })
    expect(ok.reasons.filter((x) => x.startsWith('story_word_') || x.startsWith('english_outside_island'))).toEqual([])
    expect(gate(g, { storyWords: ['meerkat'] }).reasons).toContain('english_outside_island:legs')
    expect(gate(g).reasons).toContain('english_outside_island:legs')
  })
  it('proper nouns: only names listed in guide.names are excluded', () => {
    const g = withEn(1, 'Where is Gappu?', "How many of Gappu's cats?")
    expect(gate(g).reasons).toContain('english_outside_island:gappu')
    const named = { ...g, names: ['Gappu'] }
    expect(gate(named).reasons.join()).not.toContain('gappu')
    // 이름 칸에 없는 다른 낱말은 그대로 막힌다(대문자 추측 없음)
    const other = withEn(1, 'Where is Gappu?', 'Where is Mango?')
    expect(gate({ ...other, names: ['Gappu'] }).reasons).toContain('english_outside_island:mango')
    expect(gate({ ...g, names: [] }).reasons).toContain('english_outside_island:gappu')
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
