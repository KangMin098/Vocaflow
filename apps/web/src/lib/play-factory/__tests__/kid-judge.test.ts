// apps/web/src/lib/play-factory/__tests__/kid-judge.test.ts
import { describe, expect, it } from 'vitest'

import { KID_JUDGE_BATCH_MAX, flaggedPages, kidInventory, kidJudgeRecord, parseKidDecisions, rightsOk, suggestKidBand, withKidJudge } from '../kid-judge'

const ID = '02b2a7e2-1ecd-4f38-8ea5-d242e93e7d9c'
const pages = ['The cat sat on a red mat in the sun.', 'The dog ran to the cat and they played all day.', 'Then the sun went down and they went home to sleep.']

describe('suggestKidBand', () => {
  it('아동 출처·걸림 없음 → kids 제안(ai_review)', () => {
    const s = suggestKidBand({ source: 'lets_read', title: 'Cat and Dog', pages })
    expect(s).toMatchObject({ band: 'kids', review: 'ai_review', flags: [] })
  })
  it('걸림 낱말이 있으면 제안 없음 · 쪽 표시', () => {
    const s = suggestKidBand({ source: 'book_dash', title: 'Grandpa', pages: [...pages, 'Grandpa died and we went to the funeral.'] })
    expect(s.band).toBeNull()
    expect(s.flags.map((f) => f.word)).toEqual(['died', 'funeral'])
    expect(flaggedPages([...pages, 'Grandpa died and we went to the funeral.'], s.flags)).toEqual([4])
  })
  it('아동 출처가 아니거나 글이 거의 없으면 제안 없음', () => {
    expect(suggestKidBand({ source: 'gutenberg', title: 'X', pages }).band).toBeNull()
    expect(suggestKidBand({ source: 'storyweaver', title: 'Hi', pages: ['Hi.'] }).band).toBeNull()
  })
})

describe('parseKidDecisions', () => {
  it('올바른 목록을 받는다', () => expect(parseKidDecisions({ decisions: [{ id: ID, band: 'kids' }] })).toEqual([{ id: ID, band: 'kids' }]))
  it('빈 목록·모르는 값·중복·한도 초과를 거절', () => {
    expect(() => parseKidDecisions({ decisions: [] })).toThrow()
    expect(() => parseKidDecisions({ decisions: [{ id: ID, band: 'auto' }] })).toThrow()
    expect(() => parseKidDecisions({ decisions: [{ id: 'x', band: 'kids' }] })).toThrow()
    expect(() => parseKidDecisions({ decisions: [{ id: ID, band: 'kids' }, { id: ID, band: 'all' }] })).toThrow()
    expect(() => parseKidDecisions({ decisions: Array.from({ length: KID_JUDGE_BATCH_MAX + 1 }, () => ({ id: ID, band: 'kids' })) })).toThrow()
  })
})

describe('kidJudgeRecord', () => {
  const now = new Date('2026-12-15T00:00:00Z')
  it('사람 판정은 human_review, 제안은 ai_review 로 따로', () => {
    const r = kidJudgeRecord('all', 'uid-1', now, suggestKidBand({ source: 'lets_read', title: 'Cat', pages }))
    expect(r).toMatchObject({ band: 'all', review: 'human_review', decided_by: 'uid-1', decided_at: '2026-12-15T00:00:00.000Z', agreed_with_suggestion: false })
    expect(r.suggestion).toMatchObject({ band: 'kids', review: 'ai_review' })
  })
  it('판정자 없으면 거절 · 기존 메타 키 보존', () => {
    expect(() => kidJudgeRecord('kids', '', now, null)).toThrow()
    const m = withKidJudge({ storyweaver: { level: '1' } }, kidJudgeRecord('kids', 'u', now, null))
    expect(m.storyweaver).toEqual({ level: '1' })
    expect((m.kid_judge as { agreed_with_suggestion: unknown }).agreed_with_suggestion).toBeNull()
  })
})

describe('kidInventory', () => {
  it('kids·CC BY 만 레벨 × 고리로 센다', () => {
    const inv = kidInventory([
      { ageBand: 'kids', license: 'CC BY 4.0', swLevel: '1', vLevel: null, loop: 'sort_pattern' },
      { ageBand: 'kids', license: 'CC BY 4.0', swLevel: '1', vLevel: null, loop: 'sort_pattern' },
      { ageBand: 'kids', license: 'CC BY-NC 4.0', swLevel: '1', vLevel: null, loop: 'sort_pattern' },
      { ageBand: null, license: 'CC BY 4.0', swLevel: null, vLevel: 2, loop: null },
      { ageBand: 'kids', license: 'CC BY 4.0', swLevel: null, vLevel: 2, loop: null },
    ])
    expect(inv).toEqual([{ level: 'SW 1', loop: '모으기·잇기', count: 2 }, { level: 'V2', loop: '판정 보류', count: 1 }])
    expect(rightsOk('CC BY-NC 4.0')).toBe(false)
  })
})

describe('kidAiSuggestionMap — 두 AI 제안(ai_review)', () => {
  it('같으면 agree, 다르거나 하나 없으면 null · 모르는 값은 버린다', async () => {
    const { kidAiSuggestionMap } = await import('../kid-judge')
    const o = (verdict: string) => ({ verdict, reasons: 'r', flag_pages: [], review: 'ai_review', actor: 'ai:x', ai_model: 'm' })
    const m = kidAiSuggestionMap({ books: [{ id: 'a', claude: o('kids'), codex: o('kids') }, { id: 'b', claude: o('kids'), codex: o('hold') }, { id: 'c', claude: o('weird'), codex: o('kids') }, { nope: 1 }] })
    expect(m.size).toBe(3)
    expect(m.get('a')?.agree).toBe('kids')
    expect(m.get('b')?.agree).toBeNull()
    expect(m.get('c')?.claude).toBeNull()
    expect(m.get('c')?.agree).toBeNull()
  })
  it('저장소 제안 파일: 157권 · 모두 ai_review · 사람 판정 기록 없음', async () => {
    const file = (await import('../kid-judge-ai-20261216.json')).default as { review: string; books: { claude: { review: string } | null; codex: { review: string } | null }[] }
    expect(file.review).toBe('ai_review')
    expect(file.books).toHaveLength(157)
    expect(JSON.stringify(file)).not.toContain('human_review')
  })
  it('섬 2 제안 파일: ai_review · 두 AI 모두 판정 · 사람 판정 기록 없음', async () => {
    const file = (await import('../kid-judge-ai-island2-20261216.json')).default as { review: string; books: { id: string; agree: string; claude: { review: string } | null; codex: { review: string } | null }[] }
    expect(file.review).toBe('ai_review')
    const { kidAiSuggestionMap } = await import('../kid-judge')
    expect(kidAiSuggestionMap(file).get('cd37c73c-2b79-4eaf-9bbc-5c7f506ee832')?.agree).toBe('kids')
    expect(JSON.stringify(file)).not.toContain('human_review')
  })
  it('섬 2 카탈로그 적재분 제안 파일: 6권 두 AI 모두 kids · ai_review', async () => {
    const file = (await import('../kid-judge-ai-island2b-20261216.json')).default as { review: string; books: { id: string; agree: string }[] }
    expect(file.review).toBe('ai_review')
    expect(file.books).toHaveLength(6)
    const { kidAiSuggestionMap } = await import('../kid-judge')
    for (const b of file.books) expect(kidAiSuggestionMap(file).get(b.id)?.agree).toBe('kids')
    expect(JSON.stringify(file)).not.toContain('human_review')
  })
})
