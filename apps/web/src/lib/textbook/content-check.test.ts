import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { contentCheck } from './content-check'
import type { LocalSampleVolume } from './local-sample'

const { volumes } = JSON.parse(readFileSync(resolve(process.cwd(), '../../scripts/textbook/everyen-sample-content.json'), 'utf8')) as { volumes: LocalSampleVolume[] }
const sample = (id: string) => structuredClone(volumes.find((v) => v.id === id)!)
const codes = (v: LocalSampleVolume) => contentCheck(v).map((f) => f.code)

describe('contentCheck editorial holds', () => {
  it('resolves shared passages and preserves the sample inputs', () => {
    const before = structuredClone(volumes)
    expect(volumes.flatMap(contentCheck)).toEqual([])
    expect(volumes).toEqual(before)
  })
  it('detects a malformed quote in a referenced passage and repeated evidence', () => {
    const v = sample('C-map')
    const item = v.activities.find((a) => a.passage_ref)!
    item.evidence_quotes = ['Not from this source.', 'Not from this source.']
    expect(contentCheck(v).map(({ id, code }) => [id, code])).toEqual([[item.id, 'quote_mismatch'], [item.id, 'duplicate_quote']])
  })
  it('does not accept invisible option differences or an answer in a title', () => {
    const v = sample('B-vocab-2')
    v.activities[0]!.choices[3] = ' 모\u200b으다 '
    v.activities[0]!.title += ' 정답은 1번'
    expect(codes(v)).toEqual(['duplicate_option', 'key_leak'])
  })
  it('finds contradictory answers even when options have moved', () => {
    const v = sample('A-reading')
    const a = v.activities[0]!
    v.activities.push({ ...a, id: 'copy', choices: [...a.choices].reverse() })
    expect(codes(v)).toContain('conflicting_keys')
    v.activities[2]!.answer = '4'
    expect(codes(v)).toContain('repeated_question')
    expect(codes(v)).not.toContain('conflicting_keys')
  })
  it('detects explicit contradictions but allows an explanation starting with a rejected option', () => {
    const v = sample('B-vocab-2')
    const e = v.activities[0]!.explanation
    e.interpretation = '정답은 3번입니다.'
    expect(codes(v)).toContain('choice_key_mismatch')
    e.interpretation = '3번은 틀렸고, 1번은 원문의 행동과 일치합니다.'
    expect(codes(v)).toEqual([])
    e.interpretation = e.observation
    expect(codes(v)).toContain('explanation_gap')
  })
  it('checks pilot wrong-option labels without enforcing markup on ordinary explanations', () => {
    const v = sample('B-vocab-2')
    const e = v.activities[0]!.explanation
    e.interpretation = "정답은 '모으다'입니다. [버리다] [가열하다] [세다] [바꾸다]"
    expect(codes(v)).toEqual(['distractor_mismatch'])
    e.interpretation = "정답은 '버리다'입니다."
    expect(codes(v)).toEqual(['choice_key_mismatch'])
  })
  it('detects answer exposure, contradictory letter cues and a conflicting key in feedback', () => {
    const v = sample('B-vocab-3')
    const a = v.activities.find(item=>item.id==='b3-reduce')!
    a.title = 'Reduced waste'
    expect(codes(v)).toEqual([])
    a.stem = "REDUCE를 떠올리세요. 첫 글자 c, 5글자. We ___ waste."
    a.explanation.interpretation = '이 조건을 만족하는 학습 낱말은 reuse입니다.'
    expect(codes(v)).toEqual(['recall_leak', 'recall_hint_mismatch', 'recall_key_mismatch'])
  })
})
