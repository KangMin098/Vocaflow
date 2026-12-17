import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { LocalSampleVolume } from './local-sample'
import { contentDecision, inputHash, reviewInput, roles } from './content-board'
import { qualityPreflight } from './quality-preflight'

const data = JSON.parse(readFileSync(resolve(process.cwd(), '../../scripts/textbook/everyen-sample-content.json'), 'utf8')) as { volumes: LocalSampleVolume[] }
const current = data.volumes.find((v) => v.id === 'B-vocab-2')!
const book = {...current, activities:current.activities.slice(0,3)}

describe('editorial quality prompts', () => {
  it('covers all current editions and refuses omitted targets and recycled retrieval', () => {
    expect(data.volumes.flatMap(qualityPreflight)).toEqual([])
    const v=structuredClone(current)
    v.new_words!.push('forget')
    expect(qualityPreflight(v).some(x=>x.issue.includes('forget'))).toBe(true)
    v.new_words=[]
    expect(qualityPreflight(v).length).toBeGreaterThan(0)
    const a=book.activities[0]!
    const repeated={...book,activities:[a,{...a,id:'alternate',passage:'We collect stamps.'},book.activities[2]!]}
    expect(qualityPreflight(repeated).some(x=>x.issue.includes('새 문맥 인출'))).toBe(true)
  })

  it('holds a weak edition despite three unanimous answer ballots',()=>{
    const digest=inputHash(reviewInput(book))
    const answers=Object.fromEntries(book.activities.map((a,i)=>[i+1,a.answer]))
    const board=roles.map(role=>({role,session:role,models:['claude-fixture'],digest,answers,issues:[]}))
    const result=contentDecision(book,board)
    expect(result.conclusion).toBe('hold')
    expect(result.items.flatMap(i=>i.checks).filter(c=>c.code==='editorial_revision')).toHaveLength(3)
  })

  it('distinguishes a verb repeated in the same sentence from transfer to another context', () => {
    const findings = qualityPreflight(book)
    expect(findings.filter((f) => f.id === 'b2-collect').map((f) => f.issue)).toEqual(['collect의 연습 문맥이 한 가지임'])
    expect(findings.some((f) => f.id === 'b2-protect' && f.issue.includes('인출'))).toBe(true)
    const revised = structuredClone(book)
    revised.activities[2]!.passage = 'We collect shells on the beach.'
    expect(qualityPreflight(revised).some((f) => f.id === 'b2-collect')).toBe(false)
  })

  it('detects shuffled identical distractors and verbatim feedback without mutating the book', () => {
    const revised = structuredClone(book)
    const a = revised.activities[0]!
    revised.activities.push({ ...a, id: 'new', choices: [...a.choices].reverse(), answer: '5' })
    const before = structuredClone(revised)
    const issues = qualityPreflight(revised).filter((f) => f.id === 'new').map((f) => f.issue)
    expect(issues.some((i) => i.includes('오답 4개'))).toBe(true)
    expect(issues.some((i) => i.includes('해석 문구'))).toBe(true)
    expect(revised).toEqual(before)
  })

  it('resolves passage references and ignores incidental words and ambiguous targets', () => {
    const revised = structuredClone(book)
    const a = revised.activities[0]!
    revised.new_words = ['collect', 'rain']
    revised.activities = [{ ...a, id: 'source', type: 'topic' }, { ...a, passage: undefined, passage_ref: 'source' }]
    expect(qualityPreflight(revised).some((f) => f.id === a.id && f.issue.startsWith('collect의 연습'))).toBe(true)
    expect(qualityPreflight(revised).filter(f=>f.issue.includes('rain')).map(f=>f.issue)).toEqual(['rain 선택 연습 없음'])
    revised.activities[1]!.stem = 'collect와 rain을 비교하세요.'
    expect(qualityPreflight(revised).some((f) => f.issue.includes('인출'))).toBe(false)
  })

  it('spots whitespace duplicates but preserves meaningful case distinctions in syntax tasks', () => {
    const a = book.activities[0]!
    const volume = { ...book, series: 'syntax', activities: [{ ...a, type: 'grammar_choice', choices: ['I', 'i', 'you', 'he', 'she'] }] }
    expect(qualityPreflight(volume)).toEqual([])
    volume.activities[0]!.choices[4] = ' he '
    expect(qualityPreflight(volume).map((f) => f.id)).toEqual([a.id])
  })
})
