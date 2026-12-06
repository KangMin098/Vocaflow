// apps/web/src/lib/csat/__tests__/takeaway.test.ts
//
// 가져갈 한 줄(지시문 6 §5)의 정본 계약 — 교수 계약과 같은 26유형 · 묶음 후렴과 글자까지 같음 · 「단,」 없는 한 줄 금지 ·
// 비울 낱말은 한 줄 안에 한 번씩 · 내 기준 노트에 사례 문장이 붙는다.
import { describe, expect, it } from 'vitest'

import { bankOf } from '@/components/csat/bundle/Takeaway'
import { criterionViewOf } from '../criteria/my-criteria'
import { TEACHING_MODELS } from '../teaching-contract'
import { lineParts, TAKEAWAYS, takeawayOf } from '../takeaway'

import blank from '../bundles/blank-01.lecture.json'
import gist from '../bundles/gist-01.lecture.json'
import grammar from '../bundles/grammar-01.lecture.json'
import insert from '../bundles/insert-01.lecture.json'
import irrelevant from '../bundles/irrelevant-01.lecture.json'
import purpose from '../bundles/purpose-01.lecture.json'
import blankDef from '../bundles/blank-01.json'
import gistDef from '../bundles/gist-01.json'
import grammarDef from '../bundles/grammar-01.json'
import insertDef from '../bundles/insert-01.json'
import irrelevantDef from '../bundles/irrelevant-01.json'
import purposeDef from '../bundles/purpose-01.json'

const BUNDLES = [
  [purposeDef, purpose],
  [blankDef, blank],
  [insertDef, insert],
  [gistDef, gist],
  [irrelevantDef, irrelevant],
  [grammarDef, grammar],
] as const

describe('가져갈 한 줄 — 정본', () => {
  it('교수 계약과 같은 26유형이 모두 한 줄과 「단,」 을 갖는다', () => {
    expect(Object.keys(TAKEAWAYS).sort()).toEqual(Object.keys(TEACHING_MODELS).sort())
    expect(Object.keys(TAKEAWAYS)).toHaveLength(26)
    for (const [id, t] of Object.entries(TAKEAWAYS)) {
      expect(t.line.trim(), id).not.toBe('')
      expect(t.but.trim(), id).not.toBe('')
      // 두 마디(지시문 7 §1): 본질 + 방법, 마디마다 16음절 안팎 · 틀 낱말(기준 · 누적)로 채운 마디 금지
      expect(t.line, id).toBe(`${t.core} ${t.method}`)
      for (const part of [t.core, t.method]) {
        expect(part.replace(/[^가-힣]/g, '').length, `${id} ${part}`).toBeLessThanOrEqual(20)
        expect(part, id).not.toMatch(/기준|누적/)
      }
    }
    expect(takeawayOf('NOPE')).toBeNull()
  })

  it('묶음이 있는 유형은 한 줄이 그 묶음 강의의 후렴과 글자까지 같고, 채우기 재료가 있다', () => {
    for (const [def, lecture] of BUNDLES) {
      const t = takeawayOf(def.typeId)!
      expect(t.line, def.typeId).toBe(lecture.refrain)
      expect(t.fill, def.typeId).toBeDefined()
    }
  })

  it('비울 두 낱말은 한 줄 안에 한 번씩만 나오고, 틀린 조각은 정답 조각과 겹치지 않으며 왜 아닌지 한 문장을 갖는다', () => {
    for (const [id, t] of Object.entries(TAKEAWAYS)) {
      if (!t.fill) continue
      for (const h of t.fill.holes) {
        expect(t.line.split(h).length - 1, `${id} ${h}`).toBe(1)
      }
      // 채울 낱말은 본질 마디에서 하나, 방법 마디에서 하나
      expect(t.core, id).toContain(t.fill.holes[0])
      expect(t.method, id).toContain(t.fill.holes[1])
      expect(t.fill.decoys.length, id).toBeGreaterThanOrEqual(2)
      for (const d of t.fill.decoys) {
        expect(t.fill.holes, id).not.toContain(d.text)
        expect(d.why.trim(), id).not.toBe('')
        // 정오 색 · 벌점 말 없음 — 「틀렸」 · 「오답」 · 「점」 을 자막에 쓰지 않는다
        expect(d.why, id).not.toMatch(/틀렸|오답|감점/)
      }
    }
  })

  it('한 줄 조각 — 비운 곳만 빈칸, 이어 붙이면 원래 한 줄', () => {
    const t = takeawayOf('R-PURPOSE')!
    const both = lineParts(t.line, t.fill!.holes)
    expect(both.filter((p) => p.kind === 'hole').map((p) => p.text)).toEqual(['시키는 일', '목적어'])
    expect(both.map((p) => p.text).join('')).toBe(t.line)
    const one = lineParts(t.line, t.fill!.holes, [0])
    expect(one.filter((p) => p.kind === 'hole')).toHaveLength(1)
    expect(one.map((p) => p.text).join('')).toBe(t.line)
  })

  it('낱말 조각 — 비운 곳의 정답 조각과 틀린 조각이 섞여 있고, 떠올리기는 한 곳의 정답만 싣는다', () => {
    const t = takeawayOf('R-PURPOSE')!
    const full = bankOf(t, [0, 1])
    expect(full).toEqual(expect.arrayContaining(['시키는 일', '목적어', '많이 나온 일']))
    expect(full[0]).not.toBe('시키는 일')
    const recall = bankOf(t, [0])
    expect(recall).toContain('시키는 일')
    expect(recall).not.toContain('목적어')
  })

  it('내 기준 노트 — 한 줄 + 그 한 줄을 만난 문항 목록이 사례 문장과 함께', () => {
    const v = criterionViewOf({ tag: 't', text: '이미 일어난 일은 배경, 시키는 일이 목적. 선지에서는 동사 하나, 목적어 하나.', type: 'R-PURPOSE', sources: ['2026#18', 'M2609#18'], from: 'theater', cases: { '2026#18': '학교의 결정은 배경' } })
    expect(v.sources[0]).toMatchObject({ itemId: '2026#18', case: '학교의 결정은 배경' })
    expect(v.sources[1].case).toBeUndefined()
  })
})

describe('가져갈 한 줄 — 원장에 갈래 · 조건이 없는 유형의 손 「단,」', () => {
  // R-BLANK2 · R-IMPLY · R-TOPIC · X-BLANK2 는 원장(기준 v2.2)에 branches · conditions 가 없어 손으로 쓴 「단,」 이 그대로 쓰인다.
  // 조건 없는 요령이 되지 않게 조건 꼴(「~면,」 · 「~도,」)이어야 한다.
  it.each(['R-BLANK2', 'R-IMPLY', 'R-TOPIC', 'X-BLANK2'])('%s — 손 「단,」 이 조건 꼴로 남는다', (id) => {
    const t = takeawayOf(id)!
    expect(t.but).toBe(TAKEAWAYS[id].but)
    expect(t.but).toMatch(/(면|도), /)
  })
})
