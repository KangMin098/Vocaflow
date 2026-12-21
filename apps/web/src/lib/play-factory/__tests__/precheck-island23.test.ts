// apps/web/src/lib/play-factory/__tests__/precheck-island23.test.ts
// 섬 2~3 들머리 확인 묶음(island23-precheck.json) — 모양·가르친 낱말 제외·그림 고르기 조건·dev 판.
// 가르친 낱말 집합은 빌더(scripts/play/precheck/build.mts)와 같은 방식으로 다시 만든다(빌더가 내보내지 않는다).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CURRICULUM_UNITS } from '../../play-content/curriculum-plan'
import bundleJson from '../precheck/island23-precheck.json'
import { fitsUnitRule, focusContrast, PRECHECK_EXCLUDED } from '../precheck/rules'
import { checkUnitPrecheck, PRECHECK_ITEMS, PRECHECK_OPTIONS, PRECHECK_SCHEMA, readUnitPrecheckBundle, type UnitPrecheck } from '../unit-precheck'

const ROOT = new URL('../../../../../../', import.meta.url)
const readJson = <T>(rel: string): T => JSON.parse(readFileSync(new URL(rel, ROOT), 'utf8')) as T

type ReportOption = { word: string; ipa: string; taught: boolean; pictured: boolean }
type Report = {
  excluded: { unit_id: string; reason: string }[]
  units: { unit_id: string; items: { kind: string; word: string; options: ReportOption[] }[] }[]
}
const report = readJson<Report>('scripts/play/precheck/island23-precheck.report.json')
/** revision 2 에서 두 AI 가 모두 승인해 굳힌 유닛(빌더가 그대로 옮긴다). */
const r2 = readJson<{ dev_unit_ids: string[]; reviews: { kind: string; model: string; approved_unit_ids: string[] }[]; units: { unit_id: string }[] }>(
  'scripts/play/precheck/island23-precheck.r2-dev.json')
/** 판정 기준 5 를 못 채운 문항 — i3-l13-u4 는 아직 안 가르친 u_e·e_e 낱말이 다섯뿐이라 complete 에 맞는 초점 대비 낱말이 풀에 없다(다음 검수에 알림). */
const KNOWN_NO_FOCUS = ['i3-l13-u4#5']

/** build.mts 「가르친 낱말(유닛별 누적)」과 같은 계산 — 섬 1 꾸러미 전용 유닛 + 코스 계획 newWords·sightWords·practiceWords + 꾸러미 낱말. */
const taughtThrough = (() => {
  const letter = readJson<{ units: { id: string; wordIds: string[]; courseIds: string[]; quizId?: string }[]; courses: { id: string }[]; quizzes: { id: string }[] }>(
    'scripts/kids/letter-island/letter-island-release.bundle.json')
  const wordsIn = (v: unknown, out: Set<string>): void => {
    if (Array.isArray(v)) { v.forEach(x => wordsIn(x, out)); return }
    if (!v || typeof v !== 'object') return
    for (const [k, x] of Object.entries(v)) {
      if ((k === 'word' || k === 'answer') && typeof x === 'string' && /^[a-z]+$/.test(x)) out.add(x)
      else wordsIn(x, out)
    }
  }
  const bundleWordsOf = new Map<string, Set<string>>()
  for (const u of letter.units) {
    const s = new Set<string>(u.wordIds)
    for (const c of letter.courses.filter(c => u.courseIds.includes(c.id))) wordsIn(c, s)
    for (const q of letter.quizzes.filter(q => q.id === u.quizId)) wordsIn(q, s)
    bundleWordsOf.set(u.id, s)
  }
  const acc = new Set<string>()
  const out = new Map<string, Set<string>>()
  for (const u of letter.units) if (!CURRICULUM_UNITS.some(c => c.id === u.id)) bundleWordsOf.get(u.id)!.forEach(w => acc.add(w))
  for (const u of CURRICULUM_UNITS) {
    for (const w of [...u.newWords, ...(u.sightWords ?? []), ...(u.practiceWords ?? [])]) acc.add(w)
    bundleWordsOf.get(u.id)?.forEach(w => acc.add(w))
    out.set(u.id, new Set(acc))
  }
  return out
})()

const bundle = readUnitPrecheckBundle(bundleJson)
const units: UnitPrecheck[] = bundle?.units ?? []
/** 글자 이름·대소문자 유닛 — 첫소리 듣고 고르기로 재지 못해 들머리 확인을 두지 않는다(2026-12-21 두 AI 검수 · 사용자 결정 거리). */
const EXCLUDED = Object.keys(PRECHECK_EXCLUDED)
const island23 = CURRICULUM_UNITS.filter(u => (u.island === 2 || u.island === 3) && !EXCLUDED.includes(u.id)).map(u => u.id)

describe('섬 2~3 들머리 확인 묶음', () => {
  it('스키마·dev 판 — 읽히고 release 는 dev 다', () => {
    expect(bundle).not.toBeNull()
    expect((bundleJson as { schema: string }).schema).toBe(PRECHECK_SCHEMA)
    expect((bundleJson as { release: string }).release).toBe('dev')
    expect(bundle!.release).toBe('dev')
  })

  it('58 유닛 × 다섯 문항 — 섬 2~3 유닛(글자 이름 두 유닛 제외)을 코스 순서대로 하나씩', () => {
    expect(units).toHaveLength(58)
    expect(units.map(u => u.unit_id)).toEqual(island23)
    for (const u of units) expect(u.items).toHaveLength(PRECHECK_ITEMS)
    expect(report.excluded.map(e => e.unit_id)).toEqual(EXCLUDED)
    for (const e of report.excluded) expect(e.reason).toBe('letter-name units — precheck not applicable')
  })

  it('정답 낱말이 그 유닛의 글자-소리 규칙에 IPA 로 맞는다', () => {
    const bad = report.units.flatMap(u => u.items.filter(it => !fitsUnitRule(u.unit_id, it.word, it.options.find(o => o.word === it.word)!.ipa)).map(it => `${u.unit_id}:${it.word}`))
    expect(bad).toEqual([])
  })

  it('정답 자리가 고정 순환이 아니고 고르게 흩어진다 · 다른 유닛과 같은 문항(정답+보기 셋)이 없다', () => {
    const answers = units.flatMap(u => u.items.map(it => it.answer))
    for (const a of [0, 1, 2]) expect(answers.filter(x => x === a).length).toBeGreaterThan(answers.length / 5)
    const rotation = answers.every((a, i) => a === answers[0] + i - 3 * Math.floor((answers[0] + i) / 3))
    expect(rotation).toBe(false)
    const keys = units.flatMap(u => u.items.map(it => [it.word, ...it.options.filter(o => o !== it.word).sort()].join('|')))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('모든 유닛이 checkUnitPrecheck 를 가르친 낱말 집합(빌더와 같은 계산)과 함께 통과한다', () => {
    const problems = units.flatMap(u => {
      const taught = taughtThrough.get(u.unit_id)
      expect(taught, u.unit_id).toBeDefined()
      return checkUnitPrecheck(u, taught).map(p => `${u.unit_id}:${p}`)
    })
    expect(problems).toEqual([])
  })

  it('모양 규칙 — 보기 셋 겹침 없음 · 정답 위치 안 · 정답 보기 = 낱말 · 유닛 안 낱말 반복 없음', () => {
    for (const u of units) {
      const seen = new Set<string>()
      for (const it of u.items) {
        expect(it.options).toHaveLength(PRECHECK_OPTIONS)
        expect(new Set(it.options).size).toBe(PRECHECK_OPTIONS)
        expect([0, 1, 2]).toContain(it.answer)
        expect(it.options[it.answer]).toBe(it.word)
        expect(it.options.filter(o => o === it.word)).toHaveLength(1)
        expect(seen.has(it.word), `${u.unit_id}:${it.word}`).toBe(false)
        seen.add(it.word)
      }
    }
  })

  it('근거 보고서가 묶음과 같은 문항을 담는다', () => {
    expect(report.units.map(u => u.unit_id)).toEqual(units.map(u => u.unit_id))
    for (const [k, u] of units.entries()) {
      for (const [i, it] of u.items.entries()) {
        const r = report.units[k].items[i]
        expect(r.kind).toBe(it.kind)
        expect(r.word).toBe(it.word)
        expect(r.options.map(o => o.word)).toEqual(it.options)
      }
    }
  })

  it('read_pick 은 보기 셋 모두 그림이 있을 때만(보고서 pictured)', () => {
    const bad: string[] = []
    for (const [k, u] of units.entries()) {
      for (const [i, it] of u.items.entries()) {
        if (it.kind !== 'read_pick') continue
        const opts = report.units[k].items[i].options
        if (!opts.every(o => o.pictured)) bad.push(`${u.unit_id}#${i + 1}`)
      }
    }
    expect(bad).toEqual([])
  })

  type Review = { kind: string; model: string; revision: number; scope_unit_ids: string[]; approved_unit_ids: string[] }
  const raw = bundleJson as unknown as { revision: number; reviews: Review[]; dev_unit_ids: string[]; units: { unit_id: string }[] }

  it('revision 3 — 판마다 서로 다른 두 AI(ai_review) 검수 기록', () => {
    expect(raw.revision).toBe(3)
    for (const rev of [2, 3]) {
      const rs = raw.reviews.filter(r => r.revision === rev)
      expect(rs.length, `rev ${rev}`).toBeGreaterThanOrEqual(2)
      for (const r of rs) expect(r.kind).toBe('ai_review')
      expect(new Set(rs.map(r => r.model.split('-')[0])).size, `rev ${rev}`).toBeGreaterThanOrEqual(2)
    }
  })

  it('개발 사용 유닛 = 그 유닛을 검수한 판의 두 AI 가 모두 승인 · revision 2 승인 31 유닛은 바이트까지 같다', () => {
    const now = new Map(raw.units.map(u => [u.unit_id, u]))
    const then = new Map(r2.units.map(u => [u.unit_id, u]))
    for (const id of r2.dev_unit_ids) {
      expect(raw.dev_unit_ids, id).toContain(id)
      expect(JSON.stringify(now.get(id)), id).toBe(JSON.stringify(then.get(id)))
    }
    for (const id of raw.dev_unit_ids) {
      expect(now.has(id), id).toBe(true)
      // 그 유닛을 마지막으로 다룬 판(3판 범위면 3, 아니면 2)의 검수 기록 모두가 승인해야 한다
      const rev = raw.reviews.some(r => r.revision === 3 && r.scope_unit_ids.includes(id)) ? 3 : 2
      for (const r of raw.reviews.filter(x => x.revision === rev)) expect(r.approved_unit_ids, `${id} rev ${rev} ${r.model}`).toContain(id)
    }
  })

  it('판정 기준 5 — 다시 만든 유닛의 모든 문항에 정답과 유닛 초점 소리 하나에서만 다른 보기가 있다', () => {
    const dev = new Set(r2.dev_unit_ids)
    const bad = report.units.filter(u => !dev.has(u.unit_id)).flatMap(u => u.items.map((it, i) => {
      const ipa = it.options.find(o => o.word === it.word)!.ipa
      return it.options.some(o => o.word !== it.word && focusContrast(u.unit_id, it.word, ipa, o.ipa, o.word)) ? null : `${u.unit_id}#${i + 1}`
    })).filter(Boolean)
    expect(bad).toEqual(KNOWN_NO_FOCUS)
  })
})
