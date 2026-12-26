// apps/web/src/lib/csat/__tests__/takeaway.test.ts
//
// 가져갈 한 줄(지시문 6 §5)의 정본 계약 — 원장(기준 v2.2 takeaway 칸)만 읽는다 · 교수 계약과 같은 26유형 ·
// 묶음 강의 후렴 · 문항 강의 맺음과 글자까지 같음 · 「단,」 은 조건문 · 비울 낱말은 한 줄 안에 한 번씩 ·
// 옛 v1 한 줄로 저장된 내 기준도 유형으로 읽힌다 · 내 기준 노트에 사례 문장이 붙는다.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { bankOf } from '@/components/csat/bundle/Takeaway'
import { criterionViewOf } from '../criteria/my-criteria'
import { TEACHING_MODELS } from '../teaching-contract'
import built from '../method/ledger/criteria.json'
import { endingLines, isProvisionalTakeaway, isTakeawayLine, LEGACY_V1_LINES, LEGACY_V2_DRAFT_LINES, RETIRED_V2_LINES, lineParts, TAKEAWAYS, takeawayOf, takeawayTypesOfLine } from '../takeaway'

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
  it('교수 계약과 같은 26유형이 모두 원장에서 한 줄과 「단,」 을 받는다(손 글자 대체 없음)', () => {
    // 원장에 takeaway 가 빠진 유형이 있으면 여기서 실패한다 — 옛 글자로 메우지 않는다
    expect(Object.keys(TAKEAWAYS).sort()).toEqual(Object.keys(TEACHING_MODELS).sort())
    const types = built.types as Record<string, { takeaway?: { line: string; but: string; ask: string; provisional?: boolean; shown_as?: string } }>
    for (const id of Object.keys(TEACHING_MODELS)) {
      expect(types[id]?.takeaway, id).toBeDefined()
      // 잠정 유형(표본 0)은 화면에 제 줄을 내지 않고 형제 한 줄을 쓴다(INBOX 18:15 ⓐ2)
      const shown = types[id].takeaway!.provisional ? types[types[id].takeaway!.shown_as!].takeaway! : types[id].takeaway!
      expect(TAKEAWAYS[id].line, id).toBe(shown.line)
      expect(TAKEAWAYS[id].but, id).toBe(shown.but)
      expect(TAKEAWAYS[id].ask, id).toBe(shown.ask)
      // 오답은 이 물음으로 — 물음 한 문장
      expect(TAKEAWAYS[id].ask, id).toMatch(/^[^?]+\?$/)
      // 조건 없는 요령 금지 — 「…면, …」 · 「…도, …」
      expect(TAKEAWAYS[id].but, id).toMatch(/(면|도), /)
      // 새 한 줄은 옛 v1 한 줄이 아니다
      expect(LEGACY_V1_LINES[TAKEAWAYS[id].line], id).toBeUndefined()
      expect(LEGACY_V2_DRAFT_LINES[TAKEAWAYS[id].line], id).toBeUndefined()
    }
    expect(isProvisionalTakeaway('X-BLANK2')).toBe(true)
    expect(TAKEAWAYS['X-BLANK2'].line).toBe(TAKEAWAYS['R-BLANK2'].line)
    expect(Object.keys(TAKEAWAYS).filter(isProvisionalTakeaway)).toEqual(['X-BLANK2'])
    expect(Object.keys(TAKEAWAYS)).toHaveLength(26)
    for (const [id, t] of Object.entries(TAKEAWAYS)) {
      expect(t.line.trim(), id).not.toBe('')
      expect(t.but.trim(), id).not.toBe('')
      // 두 마디: 본질 20음절 안팎(24 이하) + 방법 25음절 안팎(30 이하) · 틀 낱말(기준 · 누적) · 분석 용어 금지(INBOX 18:15 ⓐ1)
      expect(t.line, id).toBe(`${t.core} ${t.method}`)
      expect(t.core.replace(/[^가-힣]/g, '').length, `${id} ${t.core}`).toBeLessThanOrEqual(24)
      expect(t.method.replace(/[^가-힣]/g, '').length, `${id} ${t.method}`).toBeLessThanOrEqual(30)
      for (const part of [t.core, t.method, t.but, t.ask]) {
        expect(part, id).not.toMatch(/기준|누적/)
        expect(part, id).not.toMatch(/역접|축|성분|층위|대응 문장|표지/)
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

  it('후렴 = 한 줄 — 모든 묶음 강의의 후렴 · 맺음이 그 유형의 새 한 줄, 문항 강의의 맺음은 새 한 줄 또는 조건 갈래 맺음(core + but)이고 옛 v1 글자는 남지 않는다', () => {
    const dir = path.resolve(__dirname, '..')
    const legacy = new Set([...Object.keys(LEGACY_V1_LINES), ...Object.keys(LEGACY_V2_DRAFT_LINES), ...Object.keys(RETIRED_V2_LINES)])
    // 본질만 따로 쓴 자리도 옛 글자가 남지 않는다 — 18:15 고침에서 그대로 둔 본질은 제외
    const nowCores = new Set(Object.values(TAKEAWAYS).map((t) => t.core))
    const legacyCores = new Set([...legacy].map((l) => l.slice(0, l.indexOf('. ') + 1)).filter((c) => !nowCores.has(c)))
    const strings = (v: unknown, out: string[] = []): string[] => {
      if (typeof v === 'string') out.push(v)
      else if (Array.isArray(v)) v.forEach((x) => strings(x, out))
      else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out))
      return out
    }
    const allLines = new Set(Object.values(TAKEAWAYS).map((t) => t.line))
    const allCondLines = new Set(Object.values(TAKEAWAYS).map((t) => t.conditionLine))
    for (const t of Object.values(TAKEAWAYS)) for (const b of t.branchLines) allCondLines.add(b.line)
    for (const f of fs.readdirSync(path.join(dir, 'bundles')).filter((x) => x.endsWith('.lecture.json'))) {
      const lec = JSON.parse(fs.readFileSync(path.join(dir, 'bundles', f), 'utf8'))
      const def = JSON.parse(fs.readFileSync(path.join(dir, 'bundles', f.replace('.lecture', '')), 'utf8'))
      const line = takeawayOf(def.typeId)!.line
      expect(lec.refrain, f).toBe(line)
      for (const s of strings(lec)) {
        expect(legacy.has(s) || legacyCores.has(s), `${f}: ${s}`).toBe(false)
        if (allLines.has(s)) expect(s, f).toBe(line)
      }
    }
    let endings = 0
    for (const f of fs.readdirSync(path.join(dir, 'items')).filter((x) => x.endsWith('.json'))) {
      const j = JSON.parse(fs.readFileSync(path.join(dir, 'items', f), 'utf8')) as { items: Record<string, { type_id: string; lecture?: unknown }> }
      for (const [id, it] of Object.entries(j.items)) {
        if (!it.lecture) continue
        const t = takeawayOf(it.type_id)!
        for (const s of strings(it.lecture)) {
          expect(legacy.has(s) || legacyCores.has(s), `${id}: ${s}`).toBe(false)
          // 맺음 = 유형 한 줄, 조건 갈래로 푼 문항은 core + but(검수 세션 19:45 ㉮)
          if (allLines.has(s) || allCondLines.has(s)) {
            expect(endingLines(t), id).toContain(s)
            endings++
          }
        }
      }
    }
    expect(endings).toBeGreaterThan(600)
  })

  it('화면에 줄이 나오는 유형은 모두 빈 곳 재료가 있다 — 없으면 채우기도 다시 떠올리기도 열리지 않는다', () => {
    expect(Object.keys(TAKEAWAYS).filter((id) => !TAKEAWAYS[id].fill)).toEqual([])
    // 떠올리기는 본질 마디의 빈 곳 하나 — 틀린 조각이 다른 마디의 정답과 겹치면 답이 둘이 된다
    for (const [id, t] of Object.entries(TAKEAWAYS)) expect(new Set([...t.fill!.holes, ...t.fill!.decoys.map((d) => d.text)]).size, id).toBe(2 + t.fill!.decoys.length)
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
    expect(both.filter((p) => p.kind === 'hole').map((p) => p.text)).toEqual(['바라는 일', '시키는 행동'])
    expect(both.map((p) => p.text).join('')).toBe(t.line)
    const one = lineParts(t.line, t.fill!.holes, [0])
    expect(one.filter((p) => p.kind === 'hole')).toHaveLength(1)
    expect(one.map((p) => p.text).join('')).toBe(t.line)
  })

  it('낱말 조각 — 비운 곳의 정답 조각과 틀린 조각이 섞여 있고, 떠올리기는 한 곳의 정답만 싣는다', () => {
    const t = takeawayOf('R-PURPOSE')!
    const full = bankOf(t, [0, 1])
    expect(full).toEqual(expect.arrayContaining(['바라는 일', '시키는 행동', '많이 나온 일']))
    expect(full[0]).not.toBe('바라는 일')
    const recall = bankOf(t, [0])
    expect(recall).toContain('바라는 일')
    expect(recall).not.toContain('시키는 행동')
  })

  it('내 기준 노트 — 한 줄 + 그 한 줄을 만난 문항 목록이 사례 문장과 함께', () => {
    const v = criterionViewOf({ tag: 't', text: '이미 일어난 일은 배경, 시키는 일이 목적. 선지에서는 동사 하나, 목적어 하나.', type: 'R-PURPOSE', sources: ['2026#18', 'M2609#18'], from: 'theater', cases: { '2026#18': '학교의 결정은 배경' } })
    expect(v.sources[0]).toMatchObject({ itemId: '2026#18', case: '학교의 결정은 배경' })
    expect(v.sources[1].case).toBeUndefined()
  })
})

describe('가져갈 한 줄 — 옛 v1 한 줄로 저장된 내 기준', () => {
  // 17:55 결정으로 한 줄 글자가 바뀌었다. 저장 기록은 지우거나 옮기지 않고, 옛 글자를 유형으로 읽어 같은 묶음에 둔다.
  it('옛 v1 한 줄은 여전히 가져갈 한 줄로 읽히고 유형을 돌려준다', () => {
    expect(takeawayTypesOfLine('이미 일어난 일은 배경, 시키는 일이 목적. 선지에서는 동사 하나, 목적어 하나.')).toEqual(['R-PURPOSE'])
    expect(takeawayTypesOfLine('빈칸은 지문에 이미 있는 말을 다시 말한 자리. 넣어 읽어 그 말과 같은 뜻인지 본다.')).toEqual(['R-BLANK', 'X-BLANK'])
    for (const [line, ids] of Object.entries(LEGACY_V1_LINES)) {
      expect(isTakeawayLine(line), line).toBe(true)
      for (const id of ids) expect(TAKEAWAYS[id], id).toBeDefined()
    }
    // 26유형 모두 옛 줄 표에 있다(저장 기록이 어느 유형이든 갈 곳이 있다)
    expect(new Set(Object.values(LEGACY_V1_LINES).flat()).size).toBe(26)
  })

  it('18:15 말 고침 전 v2 한 줄도 유형으로 읽힌다', () => {
    for (const [line, ids] of Object.entries(LEGACY_V2_DRAFT_LINES)) {
      expect(takeawayTypesOfLine(line), line).toEqual(ids)
      expect(Object.values(TAKEAWAYS).some((t) => t.line === line), line).toBe(false)
    }
  })

  it('새 한 줄은 그 유형 하나로, 한 줄이 아닌 글은 빈 배열', () => {
    expect(takeawayTypesOfLine(takeawayOf('R-PURPOSE')!.line)).toEqual(['R-PURPOSE'])
    expect(isTakeawayLine('내가 쓴 다른 기준')).toBe(false)
  })
})
