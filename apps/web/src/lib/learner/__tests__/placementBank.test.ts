// apps/web/src/lib/learner/__tests__/placementBank.test.ts
import { regularStems, describe, expect, it } from 'vitest'

import type { PlacementItem } from '../placement'
import { regularStems,
  UNSUITABLE_ALL,
  UNSUITABLE_MINOR,
  filterPlacementItems,
  isUnsuitable,
  lemmaOf,
  looksEnglish,
  type DictInfo,
} from '../placementBank'

const d = (word: string, forms: string[] = [], baseWord: string | null = null, hasMeaning = true): DictInfo => ({
  word,
  hasMeaning,
  inflectedForms: forms,
  baseWord,
})
const DICT = new Map<string, DictInfo>(
  [
    d('be', ['am', 'is', 'are', 'was', 'were', 'been', 'being']),
    d('were'), d('are'), d('been'), d('being'),
    d('take', ['takes', 'taking', 'took', 'taken']), d('taking'), d('takings'),
    d('can'), d('canned'),
    d('narrow', ['narrowed']), d('narrows'),
    d('travel'), d('park'), d('enter'), d('round'),
    d('relation'), d('relationship', [], 'relation'), d('relations', [], 'relation'),
    d('sperm'), d('birthing'), d('concertacion'), d('kill'), d('glow'), d('thus'),
    d('nomeaning', [], null, false),
  ].map((x) => [x.word, x]),
)
let n = 0
const item = (word: string, level: number): PlacementItem => ({ id: `id-${n++}`, word, level })

describe('사전·뿌리', () => {
  it('굴절형의 뿌리 — 불규칙 목록과 규칙 어미, 한 번 연쇄', () => {
    expect(lemmaOf('were', DICT)).toBe('be')
    expect(lemmaOf('being', DICT)).toBe('be')
    expect(lemmaOf('takings', DICT)).toBe('take')
    expect(lemmaOf('canned', DICT)).toBe('can')
    expect(lemmaOf('narrows', DICT)).toBe('narrow')
    expect(lemmaOf('thus', DICT)).toBe('thus')
    expect(lemmaOf('glow', DICT)).toBe('glow')
  })
  it('영어 모양', () => {
    expect(looksEnglish('concertacion')).toBe(false)
    expect(looksEnglish('Glow')).toBe(false)
    expect(looksEnglish('glow')).toBe(true)
  })
  it('부적절 낱말 — 성·해부는 모든 구간, 폭력·약물은 미성년만', () => {
    expect(isUnsuitable('sperm', 'general')).toBe(true)
    expect(isUnsuitable('birthing', 'high')).toBe(true)
    expect(isUnsuitable('kill', 'elementary')).toBe(true)
    expect(isUnsuitable('kill', 'general')).toBe(false)
    expect(isUnsuitable('glow', 'preschool')).toBe(false)
    for (const w of [...UNSUITABLE_ALL, ...UNSUITABLE_MINOR]) expect(w).toMatch(/^[a-z]+$/)
  })
})

describe('문항 거르기', () => {
  const bank = [
    item('were', 1), item('are', 1), item('been', 1), item('being', 1), item('be', 1),
    item('takings', 2), item('canned', 2), item('nomeaning', 2), item('notindict', 2),
    item('relationship', 4), item('relations', 4), item('relation', 4), item('travel', 4),
    item('kill', 6), item('narrows', 8), item('sperm', 8), item('birthing', 7), item('glow', 9), item('concertacion', 11),
  ]
  it('표제어·뜻 있음·기본형만, 같은 뿌리는 한 번', () => {
    const words = filterPlacementItems(bank, DICT, 'general').map((i) => i.word)
    expect(words).toEqual(expect.arrayContaining(['be', 'relationship', 'relation', 'travel', 'kill', 'glow']))
    for (const bad of ['were', 'are', 'been', 'being', 'takings', 'canned', 'nomeaning', 'notindict', 'narrows', 'sperm', 'birthing', 'concertacion']) {
      expect(words).not.toContain(bad)
    }
  })
  it('미성년 구간은 폭력 낱말도 뺀다', () => {
    expect(filterPlacementItems(bank, DICT, 'middle').map((i) => i.word)).not.toContain('kill')
  })
  it('한 칸 안에서 같은 가족이 이어지지 않는다', () => {
    const v4 = filterPlacementItems(bank, DICT, 'general').filter((i) => i.level === 4).map((i) => i.word)
    expect(v4).toHaveLength(3)
    const fam = (w: string) => (w.startsWith('relation') ? 'relation' : w)
    // relation 가족이 둘(relationship · relation)이고 다른 가족 하나 — 가운데 끼워 넣는다
    expect(fam(v4[0]!)).not.toBe(fam(v4[1]!))
    expect(fam(v4[1]!)).not.toBe(fam(v4[2]!))
  })
})

describe('regularStems — 세 글자 -ed 낱말', () => {
  it('bed · red 는 be · re 의 굴절로 보지 않는다(8막 점검)', () => {
    expect(regularStems('bed')).toEqual([])
    expect(regularStems('red')).toEqual([])
  })
  it('네 글자 이상 -ed 는 여전히 뿌리를 낸다', () => {
    expect(regularStems('used')).toContain('use')
    expect(regularStems('canned')).toContain('can')
  })
})
