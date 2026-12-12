// apps/web/src/lib/csat/method/__tests__/ledger-build.test.ts
//
// M5 원장 기입 — 빌드 원장(기준 v2.2)이 학습자 칸만 담고, 가져갈 한 줄 · 교수 모델 · overlay 가 원장에서 읽히는지.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import built from '../ledger/criteria.json'
import { ACTIVE_LEDGER, getCriteria } from '../ledger'
import { ACTIVE_OVERLAY, analysisWithOverlay } from '../overlay'
import { TAKEAWAYS, takeawayOf } from '../../takeaway'
import { TEACHING_MODELS, teachingModelOf } from '../../teaching-contract'

const ROOT = path.resolve(__dirname, '../../../../../../..')
const TYPES = Object.keys(TEACHING_MODELS).sort()
const INTERNAL = ['n', 'pct', 'ids', 'basis', 'v1', 'v2', 'weak', 'why_changed', 'roots', 'extra', 'numbers', 'note', 'absorbed_conditions', 'dropped_conditions', 'from_conditions', 'count_basis']

function keysDeep(v: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(v)) v.forEach((x) => keysDeep(x, out))
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) {
      out.add(k)
      keysDeep(x, out)
    }
  return out
}

describe('M5 원장 빌드본', () => {
  it('빌드 스크립트를 다시 돌려도 같은 파일이다(재실행 안전 · 낡지 않음)', () => {
    expect(() => execFileSync(process.execPath, [path.join(ROOT, 'scripts/csat/method/m5/build-ledger.mjs'), '--check'], { cwd: ROOT, stdio: 'pipe' })).not.toThrow()
  })

  it('모든 걸음에 말하는 꼴(say)이 있고 유형 안에서 겹치지 않으며 분석 용어가 없다', () => {
    const types = built.types as Record<string, { method: { step: string; say?: string }[] }>
    for (const id of TYPES) {
      const says = types[id].method.map((m) => m.say ?? '')
      for (const s of says) {
        expect(s.trim().length, id).toBeGreaterThan(0)
        expect(s, id).not.toMatch(/성분|축|역접|대조|부정 말|대응|층위|표지|모양/)
      }
      expect(new Set(says).size, id).toBe(says.length)
      for (const m of getCriteria(id)!.method) expect(m.say, id).toBeTruthy()
    }
  })

  it('26유형 모두 원장에 있고 교수 계약과 같은 키다', () => {
    expect(Object.keys(built.types).sort()).toEqual(TYPES)
    for (const id of TYPES) expect(getCriteria(id), id).not.toBeNull()
    expect(ACTIVE_LEDGER?.version).toBe('2.2')
  })

  it('내부 전용 칸(수 · 문항 id · 근거 메모 · holdout)은 걷어 냈다', () => {
    const keys = keysDeep(built.types)
    for (const k of INTERNAL) expect(keys.has(k), k).toBe(false)
    const text = JSON.stringify(built.types)
    expect(text).not.toMatch(/\d{4}#\d+|holdout|관문|표본|%/i)
  })
})

describe('화면 원천이 원장에서 온다', () => {
  it('교수 모델: 관계 = 본질 · 정답 설계 = 걸음 · 오답 설계 = 오답 물음 · 함정 = 통념 판정(화면 전용 칸은 유지)', () => {
    for (const id of TYPES) {
      const c = getCriteria(id)!
      const m = teachingModelOf(id)!
      expect(m.relation, id).toBe(c.essence)
      expect(m.answerDesign, id).toBe(c.method.map((x) => x.step).join(' → '))
      expect(m.label, id).toBe(TEACHING_MODELS[id].label)
      expect(m.choiceTruth, id).toBe(TEACHING_MODELS[id].choiceTruth)
      // 통념 판정이 없는 유형(X-BLANK2)은 손으로 쓴 함정을 그대로 쓴다
      expect(m.pitfalls, id).toEqual(c.myths.length ? m.pitfalls : [])
      // 정답 번호 · 위치 같은 찍기 규칙이 원장으로 새지 않는다
      for (const p of m.pitfalls) expect(p, id).not.toMatch(/\d번|정답 번호/)
    }
  })

  it('가져갈 한 줄: 한 줄 · 「단,」 · 채우기가 모두 원장 takeaway 칸에서 온다(INBOX 17:55)', () => {
    const types = built.types as Record<string, { takeaway?: { core: string; method: string; line: string; but: string; ask: string; fill?: unknown; provisional?: boolean; shown_as?: string } }>
    for (const id of TYPES) {
      const t = takeawayOf(id)!
      const own = types[id].takeaway!
      expect(own.ask, id).toMatch(/\?$/)
      // 잠정(표본 0) 유형은 원장에 제 줄을 「잠정」으로 두고 화면은 형제 한 줄(INBOX 18:15 ⓐ2)
      const k = own.provisional ? types[own.shown_as!].takeaway! : own
      if (own.provisional) expect(id).toBe('X-BLANK2')
      expect(k, id).toBeDefined()
      expect(t.line, id).toBe(k.line)
      expect(k.line, id).toBe(`${k.core} ${k.method}`)
      expect(t.but, id).toBe(k.but)
      expect(t.ask, id).toBe(k.ask)
      expect(t.fill, id).toEqual(k.fill)
      expect(t, id).toMatchObject(TAKEAWAYS[id])
      expect(t.criteria?.essence, id).toBe(getCriteria(id)!.essence)
      // 조건 없는 요령 금지
      expect(t.but, id).toMatch(/(면|도), /)
    }
  })

  it('overlay: 활성 빌드본을 읽고, 줄이 없는 문항은 원본 객체 그대로', () => {
    expect(Array.isArray(ACTIVE_OVERLAY)).toBe(true)
    const row = { item_id: 'X#1', answer_locus: { quote: 'a' } }
    if (!ACTIVE_OVERLAY.some((o) => o.item_id === 'X#1')) expect(analysisWithOverlay('X#1', row)).toBe(row)
  })
})
