// apps/web/src/lib/factory/source-slots/__tests__/similarity.test.ts
import { describe, expect, it } from 'vitest'
import { checkSimilarity, MAX_RUN, tokenize } from '../similarity'

const SOURCE = 'Researchers have long argued that habits form through repeated cues in a stable environment. ' +
  'When the setting changes, old routines often weaken and new behaviours become easier to adopt. ' +
  'This is why moving house can be a powerful moment for personal change.'

describe('표현 유사도 검사기', () => {
  it('겹침 있는 쌍 — 긴 연속 겹침은 rewrite · 글은 돌려주지 않고 위치만', () => {
    const draft = 'Some scholars say habits form through repeated cues in a stable environment, and that is all.'
    const r = checkSimilarity(SOURCE, draft)
    expect(r.verdict).toBe('rewrite')
    expect(r.reasons).toContain('long_run')
    expect(r.runs).toHaveLength(1)
    expect(r.longestRun).toBeGreaterThanOrEqual(MAX_RUN)
    const run = r.runs[0]
    expect(draft.slice(run.start, run.end)).toBe('habits form through repeated cues in a stable environment')
    expect(Object.keys(run).sort()).toEqual(['end', 'start', 'tokenStart', 'words'])
    expect(JSON.stringify(r)).not.toMatch(/habits|environment/)
  })
  it('겹침 없는 쌍 — pass', () => {
    const draft = 'A new city can reset what we do each day. Without familiar triggers, a person may find it simpler to start fresh routines, such as cycling to work instead of driving.'
    const r = checkSimilarity(SOURCE, draft)
    expect(r).toMatchObject({ verdict: 'pass', reasons: [], runs: [], longestRun: 0, covered: 0 })
  })
  it('대소문자 · 문장부호 · 굽은 따옴표 정규화', () => {
    expect(tokenize('Don’t STOP—now, ok?').map((t) => t.w)).toEqual(["don't", 'stop', 'now', 'ok'])
    const r = checkSimilarity(SOURCE, 'WHEN THE SETTING CHANGES; OLD ROUTINES, OFTEN... weaken!')
    expect(r.runs).toHaveLength(1)
    expect(r.runs[0].words).toBe(8)
  })
  it('기능어만의 5낱말은 겹침이 아님', () => {
    const r = checkSimilarity('It is one of the most of all things.', 'Yes it is one of the most of them.')
    expect(r.runs.every((x) => x.words >= 5)).toBe(true)
    expect(checkSimilarity('one of the most of', 'and one of the most of').runs).toEqual([])
  })
  it('문장 구조 겹침 — 낱말을 바꿔도 틀이 같으면 structure', () => {
    const draft = 'Teachers have long claimed that skills grow through constant drills in a quiet classroom. ' +
      'When the timetable shifts, old lessons often fade and new methods become simpler to accept.'
    const r = checkSimilarity(SOURCE, draft)
    expect(r.runs).toEqual([])
    expect(r.structure.counted).toBe(2)
    expect(r.structure.similar).toBeGreaterThanOrEqual(1)
    expect(r.reasons).toEqual(['structure'])
    expect(r.verdict).toBe('rewrite')
  })
})
