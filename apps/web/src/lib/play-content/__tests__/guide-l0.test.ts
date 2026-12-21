// apps/web/src/lib/play-content/__tests__/guide-l0.test.ts
import { describe, expect, it, vi } from 'vitest'
import { GUIDE_FLOW, guideSteps, nextGuideStep, resumeGuideStep, shouldSkipWho } from '../guide-flow'
import { checkedValue, guideUsable, judgeGuideCheck, laterLine, toGuideView } from '../guide-view'
import { memoryGuideMoments, emptyMoments, weekMoments, type GuideMomentsRow } from '../guide-moments'
import type { PlayGuidePack } from '@/lib/play-factory/guide-pack'

vi.mock('server-only', () => ({}))

const countPack = (): PlayGuidePack => ({
  version: 1, grade: 'B', island: 1, learnKo: '물고기를 세어 봐요.',
  loop: { kind: 'find_count', question_en: 'How many fish?', options: [4, 5, 6], evidence_page: 4, check: { method: 'tap_count', answer: 5 }, estimate_scored: false },
  page_notes: { page: 4, items: [1, 2, 3, 4, 5].map(i => ({ label: 'fish', x: i * 10, y: 50 })), confirmed_kind: 'ai_review' },
  moments: { link: { parentKo: '', parentTipKo: '', en: 'How many shoes?', pipKo: '신발을 세어 볼까?' } },
})
const sortPack = (): PlayGuidePack => ({
  version: 1, grade: 'B', island: 2, learnKo: '모아 봐요.',
  loop: { kind: 'sort_pattern', question_en: 'Which are round?', options: ['ball', 'box'], evidence_page: 3, check: { method: 'drag_group', answer: 'round' }, estimate_scored: false },
  page_notes: { page: 3, items: [{ label: 'ball', x: 1, y: 1, group: 'round' }, { label: 'box', x: 2, y: 2, group: 'square' }, { label: 'sun', x: 3, y: 3, group: 'round' }] },
})

describe('guide flow (L0)', () => {
  it('keeps the start values in one place', () => {
    expect(GUIDE_FLOW).toMatchObject({ echoPauseRatio: 1.3, slowRate: 0.8, sameWhoDaysToSkip: 3, deviceBookLimit: 20, dictationReplays: 1 })
  })
  it('unguided books only read and end', () => {
    expect(guideSteps({ guided: false, hasMeet: false, skipWho: false, shortOnTime: false })).toEqual(['read', 'end', 'closed'])
  })
  it('guided order, meet only with words, open+check dropped together when short on time', () => {
    expect(guideSteps({ guided: true, hasMeet: false, skipWho: false, shortOnTime: false })).toEqual(['who', 'open', 'read', 'check', 'end', 'link', 'closed'])
    expect(guideSteps({ guided: true, hasMeet: false, skipWho: true, shortOnTime: true })).toEqual(['read', 'end', 'link', 'closed'])
    expect(nextGuideStep(['who', 'open', 'read'], 'open')).toBe('read')
  })
  it('resumes a closed book at check after reading', () => {
    const steps = guideSteps({ guided: true, hasMeet: false, skipWho: false, shortOnTime: false })
    expect(resumeGuideStep(steps, { openAnswered: true, readFinished: true, checkDone: false, ended: false })).toBe('check')
    expect(resumeGuideStep(steps, { openAnswered: true, readFinished: false, checkDone: false, ended: false })).toBe('read')
    expect(resumeGuideStep(steps, null)).toBe('who')
  })
  it('stops asking who after three same days or a pip default', () => {
    expect(shouldSkipWho(null, ['pip', 'pip', 'pip'])).toEqual({ skip: true, lead: 'pip' })
    expect(shouldSkipWho(null, ['pip', 'adult', 'pip'])).toEqual({ skip: false, lead: null })
    expect(shouldSkipWho('pip', [])).toEqual({ skip: true, lead: 'pip' })
  })
})

describe('guide view (L0)', () => {
  it('ships no answer, group or order to the child screen', () => {
    const view = toGuideView('b', 2, sortPack(), 10)!
    const text = JSON.stringify(view)
    expect(text).not.toContain('"answer"')
    expect(text).not.toContain('"group"')
    expect(view.items.every(item => !('group' in item))).toBe(true)
    expect(view.openPage).not.toBe(3)
  })
  it('only draws island 1-3 loops the app supports', () => {
    expect(guideUsable({ ...countPack(), island: 4 })).toBe(false)
    expect(guideUsable({ ...countPack(), loop: { ...countPack().loop!, kind: 'why' } })).toBe(false)
  })
  it('judges counts and groups on the server values only', () => {
    expect(judgeGuideCheck(countPack(), ['5'])).toBe(true)
    expect(judgeGuideCheck(countPack(), ['4'])).toBe(false)
    expect(judgeGuideCheck(sortPack(), ['i2', 'i0'])).toBe(true)
    expect(judgeGuideCheck(sortPack(), ['i0'])).toBe(false)
    expect(checkedValue(countPack())).toBe('5')
  })
  it('writes the later line from the template and the real answers', () => {
    expect(laterLine(countPack(), '하나', '4', '5')).toBe('하나는 4라고 어림했고, 세어 보니 5였어요.')
    expect(laterLine(countPack(), '하나', '3', '7')).toBe('하나는 3이라고 어림했고, 세어 보니 7이었어요.')
  })
})

describe('guide moments (L0)', () => {
  it('stores, resumes and marks the link once', async () => {
    const port = memoryGuideMoments()
    const row: GuideMomentsRow = { childId: 'c', bookId: 'b', readAt: '2026-12-15T01:00:00.000Z', moments: { ...emptyMoments(2), estimate: '4' } }
    await port.save(row)
    expect((await port.latest('c', 'b'))?.moments.estimate).toBe('4')
    expect(await port.markLinkDone('c', 'b', row.readAt, '2026-12-15T02:00:00.000Z')).toBe(true)
    expect(await port.markLinkDone('c', 'b', row.readAt, '2026-12-15T03:00:00.000Z')).toBe(false)
  })
  it('puts moments where the estimate differed first', () => {
    const r = (readAt: string, matched: boolean): GuideMomentsRow => ({ childId: 'c', bookId: readAt, readAt, moments: { ...emptyMoments(1), matched, laterLine: 'x' } })
    expect(weekMoments([r('2026-12-15', true), r('2026-12-14', false), r('2026-12-13', true), r('2026-12-12', true)]).map(row => row.readAt)).toEqual(['2026-12-14', '2026-12-15', '2026-12-13'])
  })
})

describe('dev publish branch', () => {
  it('is closed in production even for a listed child', async () => {
    const { devGuideBranchOpen, isDevReviewedDraft } = await import('@/app/kids/_data/guide-server')
    expect(devGuideBranchOpen('c1', { NODE_ENV: 'production', PLAY_DEV_GUIDE_CHILD_IDS: 'c1' })).toBe(false)
    expect(devGuideBranchOpen('c1', { NODE_ENV: 'development', VERCEL_ENV: 'production', PLAY_DEV_GUIDE_CHILD_IDS: 'c1' })).toBe(false)
    expect(devGuideBranchOpen('c2', { NODE_ENV: 'development', PLAY_DEV_GUIDE_CHILD_IDS: 'c1' })).toBe(false)
    expect(devGuideBranchOpen('c1', { NODE_ENV: 'development', PLAY_DEV_GUIDE_CHILD_IDS: 'c1' })).toBe(true)
    const reviewed = { ...countPack(), reviews: (['english', 'fact', 'tone_safety'] as const).map(role => ({ role, actor: 'a', at: '', decision: 'approved' as const, revision: 2, reviewer_kind: 'ai_review' as const })) }
    expect(isDevReviewedDraft(reviewed, 2)).toBe(true)
    expect(isDevReviewedDraft({ ...reviewed, reviews: reviewed.reviews.slice(0, 2) }, 2)).toBe(false)
  })
})

describe('plate 1 reading rule', () => {
  it('reads release=dev or an AI-reviewed draft only for the test child in development', async () => {
    const { guideReadable } = await import('@/app/kids/_data/guide-server')
    const reviewed = { ...countPack(), reviews: (['english', 'fact', 'tone_safety'] as const).map(role => ({ role, actor: 'a', at: '', decision: 'approved' as const, revision: 2, reviewer_kind: 'ai_review' as const })) }
    const dev = { NODE_ENV: 'development', PLAY_DEV_GUIDE_CHILD_IDS: 'kid' }
    expect(guideReadable({ status: 'draft', revision: 2, elements: { guide: reviewed } }, 'kid', dev)).toEqual({ ok: true, devOnly: true })
    expect(guideReadable({ status: 'draft', revision: 2, elements: { guide: reviewed } }, 'other', dev).ok).toBe(false)
    expect(guideReadable({ status: 'approved', revision: 1, elements: { release: 'dev', guide: reviewed } }, 'kid', { NODE_ENV: 'production', PLAY_DEV_GUIDE_CHILD_IDS: 'kid' }).ok).toBe(false)
    expect(guideReadable({ status: 'approved', revision: 1, elements: { guide: reviewed } }, 'anyone', { NODE_ENV: 'production' })).toEqual({ ok: true, devOnly: false })
    expect(guideReadable({ status: 'draft', revision: 2, elements: { guide: reviewed } }, 'kid', { NODE_ENV: 'production', PLAY_DEV_GUIDE_CHILD_IDS: 'kid' }).ok).toBe(false)
    // 계약 판 11 — 읽어 줄 책 관문만 통과한 개발 발행은 이끎으로 읽히지 않는다(칸 없는 옛 발행 = 이끎 관문)
    const unreviewed = { ...countPack(), reviews: [] }
    expect(guideReadable({ status: 'in_review', revision: 2, elements: { release: 'dev', dev_gates: ['read_aloud'], guide: unreviewed } }, 'kid', dev).ok).toBe(false)
    expect(guideReadable({ status: 'in_review', revision: 2, elements: { release: 'dev', dev_gates: ['read_aloud', 'guide'], guide: unreviewed } }, 'kid', dev).ok).toBe(true)
    expect(guideReadable({ status: 'in_review', revision: 2, elements: { release: 'dev', guide: unreviewed } }, 'kid', dev).ok).toBe(true)
    // 검수된 draft 라도 이끎 관문 없이 개발 발행된 것(dev_gates 에 'guide' 없음)은 draft 길로 열지 않는다
    expect(guideReadable({ status: 'draft', revision: 2, elements: { release: 'dev', dev_gates: ['read_aloud'], guide: reviewed } }, 'kid', dev).ok).toBe(false)
    expect(guideReadable({ status: 'draft', revision: 2, elements: { release: 'dev', dev_gates: 'guide', guide: reviewed } }, 'kid', dev).ok).toBe(false)
  })
  it('judges each encoded response with loop-check', () => {
    const find = { ...countPack(), loop: { ...countPack().loop!, check: { method: 'tap_find' as const, answer: 'fish' } } }
    expect(judgeGuideCheck(find, ['i2'])).toBe(true)
    expect(judgeGuideCheck(find, ['x'])).toBe(false)
    const order: PlayGuidePack = { ...countPack(), loop: { ...countPack().loop!, kind: 'compare_order', check: { method: 'order_scenes', answer: ['b', 'a'] } }, page_notes: { page: 4, items: [{ label: 'a', x: 1, y: 1 }, { label: 'b', x: 2, y: 2 }] } }
    expect(judgeGuideCheck(order, ['i1', 'i0'])).toBe(true)
    expect(judgeGuideCheck(order, ['i0', 'i1'])).toBe(false)
    expect(judgeGuideCheck(sortPack(), ['i0', 'i0'])).toBe(false)
  })
})

describe('later line particles', () => {
  it('matches the particle to the spoken final sound', async () => {
    const { hasFinalConsonant } = await import('../guide-view')
    expect(['tree', 'five', 'two', '2', '4', 'blue'].map(hasFinalConsonant)).toEqual([false, false, false, false, false, false])
    expect(['cat', 'nine', 'long', '3', '7', '10', 'ten', '책'].map(hasFinalConsonant)).toEqual([true, true, true, true, true, true, true, true])
  })
})

describe('guide growth receipts (A7)', () => {
  it('counts the first check on the island stair and a heard say-one as speaking', async () => {
    const { guideGrowthReceipts } = await import('../guide-moments')
    const { independentStair } = await import('../growth')
    const row = (island: number | undefined, extra: Partial<import('../guide-moments').GuideMomentsRecord> = {}): GuideMomentsRow => ({ childId: 'c', bookId: `b${island}`, readAt: '2026-12-15T01:00:00.000Z',
      moments: { ...emptyMoments(1), check: { method: 'tap_count', firstResponse: ['5'], correct: true, assisted: false, independent: true, unseen: true, ...(island ? { island } : {}) }, ...extra } })
    const receipts = guideGrowthReceipts([row(1, { sayOne: 'heard', estimate: '9', lead: 'adult' }), row(3), row(undefined)])
    expect(receipts.map(r => [r.kind, r.stair])).toEqual([['listen-find', 1], ['repeat', 1], ['read-pick', 3]])
    expect(receipts.every(r => !('estimate' in r))).toBe(true)
    const stairs = independentStair(receipts)
    expect(stairs.listen.independentCount).toBe(1)
    expect(stairs.read.independentCount).toBe(1)
    expect(guideGrowthReceipts([row(1, { sayOne: 'tried' })]).some(r => r.kind === 'repeat')).toBe(false)
  })
})

describe('guide feedback aggregate (contract mapping)', () => {
  it('fills every contract field from moments, one latest read per child', async () => {
    const { guideFeedbackAggregate } = await import('../guide-feedback')
    const { feedbackStatus } = await import('@/lib/play-factory/guide-pack')
    const r = (childId: string, readAt: string, extra: Partial<import('../guide-moments').GuideMomentsRecord>): GuideMomentsRow => ({ childId, bookId: 'b', readAt, moments: { ...emptyMoments(1), ...extra } })
    const check = (correct: boolean, assisted = false) => ({ method: 'tap_count', firstResponse: ['5'], correct, assisted, independent: !assisted, unseen: true, island: 1 })
    const rows = [
      r('a', '2026-12-14T00:00:00Z', { lead: 'pip', estimate: '9' }),
      r('a', '2026-12-15T00:00:00Z', { lead: 'adult', estimate: '5', matched: true, check: check(true), laterLine: 'x', linkDoneAt: 't' }),
      r('b', '2026-12-15T00:00:00Z', { lead: 'pip', estimate: '4', matched: false, check: check(true, true), laterLine: 'x', reply: '좋아' }),
      r('c', '2026-12-15T00:00:00Z', { lead: 'pip', estimate: '5', matched: true, check: check(false) }),
      { ...r('d', '2026-12-15T00:00:00Z', { lead: 'pip' }), bookId: 'other' },
    ]
    const a = guideFeedbackAggregate('b', rows, 'find_count')
    expect(a.children).toBe(3)
    expect(a.leadShare).toEqual({ parent: 1 / 3, pip: 1 / 3, later: 1 / 3 })
    expect(a.openChoiceShare).toEqual({ '5': 2 / 3, '4': 1 / 3 })
    expect(a.estimateDiffShare).toBeCloseTo(1 / 3)
    expect(a.checkFirstTryShare).toBeCloseTo(1 / 3)
    expect([a.finishedShare, a.linkDidItShare, a.parentReplyShare]).toEqual([2 / 3, 0.5, 0.5])
    expect(feedbackStatus(a)).toBe('too_few')
    expect(guideFeedbackAggregate('none', rows).children).toBe(0)
  })
})

describe('미리 만난 낱말 기록(D1)', () => {
  it('acceptMet: 꾸러미 premeet 에 있는 낱말만, 기존 값과 합침, 없으면 null', async () => {
    const { acceptMet, guideMetWords } = await import('../guide-moments')
    expect(acceptMet(['Loom', 'hacker', 3], ['loom', 'kite'], ['kite'])).toEqual(['kite', 'loom'])
    expect(acceptMet(['zzz'], ['loom'], undefined)).toBeNull()
    expect(acceptMet('loom', ['loom'], undefined)).toBeNull()
    const row = (met?: string[]) => ({ childId: 'c', bookId: 'b', readAt: 'x', moments: { met } }) as never
    expect(guideMetWords([row(['loom']), row(['Loom', 'kite']), row()])).toEqual(['loom', 'kite'])
  })
  it('S5: 3권 이상 낱말만 복습 후보, 가장 이른 읽기 시각', async () => {
    const { metForReview, guideMetReview } = await import('../guide-moments')
    expect(metForReview(['loom', 'kite', 'cat'], { loom: 3, kite: 2 }, 3)).toEqual(['loom'])
    const row = (readAt: string, metReview?: string[]) => ({ childId: 'c', bookId: 'b', readAt, moments: { metReview } }) as never
    const m = guideMetReview([row('2026-12-10T00:00:00Z', ['loom']), row('2026-12-08T00:00:00Z', ['Loom', 'cat']), row('bad', ['x']), row('2026-12-09T00:00:00Z')])
    expect([...m.keys()]).toEqual(['loom', 'cat'])
    expect(m.get('loom')!.toISOString()).toBe('2026-12-08T00:00:00.000Z')
  })
  it('S5: 복습 후보 낱말의 처음 만난 책', async () => {
    const { guideMetReviewBooks } = await import('../guide-moments')
    const row = (bookId: string, readAt: string, metReview?: string[]) => ({ childId: 'c', bookId, readAt, moments: { metReview } }) as never
    expect([...guideMetReviewBooks([row('b2', '2026-12-10T00:00:00Z', ['loom']), row('b1', '2026-12-08T00:00:00Z', ['loom', 'cat'])])]).toEqual([['loom', 'b1'], ['cat', 'b1']])
  })
})

