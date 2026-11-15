// apps/web/src/lib/csat/map/v5/__tests__/vocab-check.test.ts
// 「짧은 확인」 첫 도구 — 어휘 확인(S10 1단계)의 완료 기준을 고정한다. 시각은 전부 주입.
//   · 채점은 서버 계산 그대로 · 결과는 빈도대별 사실 + 범위(한 숫자로 말하지 않는다) + 참고선 설명
//   · 결과는 1층(칸 상태 · 채울 칸 · 전망)에 영향이 없다 · 등급 · 점수 · 사람을 평가하는 말이 없다
//   · 2주 뒤 다른 묶음으로 다시 권하고 앞 결과와 나란히 놓는다

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { VOCAB_STRATA } from '../../../check-tools/compute'
import pilot from '../check-material/vocab-pilot-1.json'
import { DONT_KNOW, evidenceText, pickVocabSet, scoreVocab, shortChecksView, vocabCompare, vocabSays, VOCAB_METHODS, type ShortCheckRow, type VocabKey } from '../vocab-check'

const keys: VocabKey[] = pilot.items.map((i) => ({ id: i.id, stratum: i.stratum as VocabKey['stratum'], answer: i.answer }))
/** 대역마다 앞에서 몇 개를 맞히고 · 몇 개를 「모르겠어요」 로 · 나머지는 틀리게 */
const answersOf = (right: Record<string, number>, dontKnow: Record<string, number> = {}) => {
  const out: Record<string, number> = {}, seen: Record<string, number> = {}
  for (const k of keys) {
    const i = (seen[k.stratum] = (seen[k.stratum] ?? 0) + 1)
    out[k.id] = i <= (right[k.stratum] ?? 0) ? k.answer : i <= (right[k.stratum] ?? 0) + (dontKnow[k.stratum] ?? 0) ? DONT_KNOW : (k.answer % 4) + 1
  }
  return out
}
const ALL = { c1k: 6, b2k: 8, b3k: 8, b4k: 5, b5k: 4, b6_10k: 5 }

describe('재료 — 시범 묶음(서버 전용)', () => {
  it('36문항 · 빈도대 여섯 층이 다 있다 · 정답은 보기 안에 있다', () => {
    expect(pilot.items.length).toBe(36)
    expect(Object.fromEntries(VOCAB_STRATA.map((s) => [s.id, keys.filter((k) => k.stratum === s.id).length]))).toEqual(ALL)
    for (const i of pilot.items) { expect(i.options.length, i.id).toBe(4); expect(i.answer >= 1 && i.answer <= 4, i.id).toBe(true) }
    expect(new Set(pilot.items.map((i) => i.id)).size).toBe(36)
  })
  it('화면으로 가는 것은 낱말과 보기뿐이다 — 정답 · 빈도대는 싣지 않는다', () => {
    const server = fs.readFileSync(path.resolve(__dirname, '../check-server.ts'), 'utf8')
    expect(server).toMatch(/items: set\.items\.map\(\(i\) => \(\{ id: i\.id, word: i\.word, options: i\.options \}\)\)/)
    expect(server).toMatch(/^import 'server-only'$/m)
    // 채점 · 계산은 서버가 한다 — 화면이 보낸 정오를 받지 않는다
    expect(server).toMatch(/const scored = scoreVocab\(keys, answers, 4\)/)
  })
})

describe('채점과 결과', () => {
  it('빈도대별로 낸 수 · 맞힌 수 · 「모르겠어요」 를 센다 · 답하지 않은 문항은 「모르겠어요」', () => {
    const a = answersOf({ c1k: 6, b2k: 7, b3k: 5, b4k: 2, b5k: 1, b6_10k: 0 }, { b3k: 2, b6_10k: 5 })
    delete a[keys.find((k) => k.stratum === 'b5k')!.id] // 하나는 답하지 않음(맞힐 자리였다)
    const { responses, result } = scoreVocab(keys, a)
    expect(responses.length).toBe(36)
    expect(result.perStratum).toEqual([
      { stratum: 'c1k', asked: 6, correct: 6, dontKnow: 0 }, { stratum: 'b2k', asked: 8, correct: 7, dontKnow: 0 }, { stratum: 'b3k', asked: 8, correct: 5, dontKnow: 2 },
      { stratum: 'b4k', asked: 5, correct: 2, dontKnow: 0 }, { stratum: 'b5k', asked: 4, correct: 0, dontKnow: 1 }, { stratum: 'b6_10k', asked: 5, correct: 0, dontKnow: 5 },
    ])
    expect(result.estimate.status).toBe('ok')
    expect(result.estimate.low).toBeLessThan(result.estimate.high)
  })
  it('빈도대별 사실이 주된 결과다 — 「3천 대역 낱말 8개 중 5개 … 이 대역은 평가원 독해 지문 낱말의 약 7%」', () => {
    const says = vocabSays(scoreVocab(keys, answersOf({ c1k: 6, b2k: 7, b3k: 5, b4k: 2, b5k: 1, b6_10k: 0 }, { b3k: 2 })).result)
    expect(says.strata.map((s) => s.text)).toEqual([
      '1천 대역(기능어를 뺀 낱말) 낱말 6개 중 6개의 뜻을 골랐어요 — 이 대역은 평가원 독해 지문 낱말의 약 26%예요',
      '2천 대역 낱말 8개 중 7개의 뜻을 골랐어요 — 이 대역은 평가원 독해 지문 낱말의 약 11%예요',
      '3천 대역 낱말 8개 중 5개의 뜻을 골랐어요(「모르겠어요」 2개) — 이 대역은 평가원 독해 지문 낱말의 약 7%예요',
      '4천 대역 낱말 5개 중 2개의 뜻을 골랐어요 — 이 대역은 평가원 독해 지문 낱말의 약 2%예요',
      '5천 대역 낱말 4개 중 1개의 뜻을 골랐어요 — 이 대역은 평가원 독해 지문 낱말의 1%가 안 돼요',
      '6천~1만 대역 낱말 5개 중 0개의 뜻을 골랐어요 — 이 대역은 평가원 독해 지문 낱말의 약 1%예요',
    ])
  })
  it('전체 비율은 범위로만 말한다 — 한 숫자로 말하지 않고, 참고선을 넘었는지도 말하지 않는다', () => {
    const r = scoreVocab(keys, answersOf(ALL)).result
    const says = vocabSays(r)
    expect(says.range).toMatch(/^평가원 독해 지문의 낱말 가운데 뜻을 아는 것은 약 \d+~\d+% 사이로 봐요\. 36개로 본 것이라 폭이 넓고, 한 숫자로는 말할 수 없어요\.$/)
    const [lo, hi] = says.range!.match(/(\d+)~(\d+)%/)!.slice(1).map(Number)
    expect(hi - lo).toBeGreaterThanOrEqual(5) // 36문항의 폭은 좁지 않다
    expect(says.reference).toBe('연구에서는 글의 낱말 가운데 95%(최소) · 98%(넉넉)를 아는 것이 읽기의 참고선으로 쓰여요. 다른 나라 · 다른 시험에서 나온 값이고 이 시험에서 확인된 값이 아니에요. 이 문항 수로는 그 선을 넘었는지 가를 수 없어요.')
    expect(JSON.stringify(says)).not.toMatch(/못 미쳐|넘었어요|도달|미달/)
    // 문항이 없는 대역이 있으면 범위를 말하지 않는다
    expect(vocabSays(scoreVocab(keys.filter((k) => k.stratum !== 'b5k'), answersOf(ALL)).result).range).toBeNull()
  })
})

describe('2주 뒤 다시 · 앞 결과와 나란히', () => {
  const result = (right: Record<string, number>) => scoreVocab(keys, answersOf(right)).result
  const row = (id: number, day: string, setId: string, right: Record<string, number> | null, extra: Partial<ShortCheckRow> = {}): ShortCheckRow => ({ id, tool: 'vocab_check', materialRev: 'check-kice-20261115', setId, cell: null, takenAt: `${day}T03:00:00.000Z`, enteredAt: `${day}T03:05:00.000Z`, skipped: right === null, result: right ? result(right) : null, methodChosen: null, ...extra })
  const first = row(1, '2026-10-20', 'vocab-pilot-1', { ...ALL, b3k: 4, b4k: 1 })
  it('한 번 했을 때 — 결과 · 다시 권하는 날(2주 뒤) · 그날이 되면 권한다', () => {
    const v = shortChecksView([first], '2026-10-25T03:00:00.000Z', ['vocab-pilot-1'])
    expect(v.available).toBe(true)
    expect(v.vocab.latest).toMatchObject({ id: 1, setId: 'vocab-pilot-1', method: null })
    expect([v.vocab.prior, v.vocab.compare]).toEqual([null, null])
    expect([v.vocab.recheckOn, v.vocab.recheckDue]).toEqual(['2026-11-03', false])
    expect(shortChecksView([first], '2026-11-03T03:00:00.000Z', ['vocab-pilot-1']).vocab.recheckDue).toBe(true)
    // 다른 묶음이 없으면 없다고 말할 수 있게 알려 준다
    expect(v.vocab.freshSetLeft).toBe(false)
    expect(shortChecksView([first], '2026-10-25T03:00:00.000Z', ['vocab-pilot-1', 'vocab-pilot-2']).vocab.freshSetLeft).toBe(true)
  })
  it('다시 낼 묶음 — 하지 않은 묶음이 먼저 · 다 했으면 가장 오래전에 한 묶음(같은 묶음이라고 알린다)', () => {
    expect(pickVocabSet(['a', 'b'], [])).toEqual({ setId: 'a', repeat: false })
    expect(pickVocabSet(['a', 'b'], ['a'])).toEqual({ setId: 'b', repeat: false })
    expect(pickVocabSet(['a', 'b'], ['a', 'b'])).toEqual({ setId: 'a', repeat: true })
    expect(pickVocabSet(['a', 'b'], ['a', 'b', 'a'])).toEqual({ setId: 'b', repeat: true })
    expect(pickVocabSet([], [])).toBeNull()
  })
  it('두 번 했을 때 — 두 번의 사실을 나란히 놓는다(달라졌다고 평가하지 않는다)', () => {
    const second = row(2, '2026-11-04', 'vocab-pilot-2', { ...ALL, b3k: 6, b4k: 3 })
    const v = shortChecksView([first, second], '2026-11-05T03:00:00.000Z', ['vocab-pilot-1', 'vocab-pilot-2'])
    expect([v.vocab.prior!.id, v.vocab.latest!.id]).toEqual([1, 2])
    expect(v.vocab.compare!.comparable).toBe(true)
    expect(v.vocab.compare!.rows.find((r) => r.stratum === 'b3k')).toMatchObject({ before: '8개 중 4개', after: '8개 중 6개' })
    expect(v.vocab.compare!.note).toBe('다른 낱말 묶음으로 다시 한 것이에요. 두 범위가 겹치면 달라졌다고 말하기 어려워요.')
    expect(v.vocab.compare!.rangeBefore).toMatch(/^약 \d+~\d+%$/)
    expect(JSON.stringify(v.vocab.compare)).not.toMatch(/늘었|올랐|좋아졌|나아졌|떨어졌/)
    // 같은 묶음이면 기억의 영향을 말한다 · 재료 판이 다르면 나란히 놓지 않는다
    expect(vocabCompare({ result: first.result!, setId: 'x', materialRev: 'r1' }, { result: second.result!, setId: 'x', materialRev: 'r1' }).note).toContain('기억해서 맞힌 것이 섞였을 수 있어요')
    expect(vocabCompare({ result: first.result!, setId: 'x', materialRev: 'r1' }, { result: second.result!, setId: 'y', materialRev: 'r2' })).toMatchObject({ comparable: false, rows: [] })
  })
  it('건너뛴 것은 결과가 아니다 · 고른 방법은 계획의 기초 줄에 쓸 값으로 남는다 · 표를 못 읽으면 도구를 열지 않는다', () => {
    const v = shortChecksView([row(1, '2026-10-19', 'vocab-pilot-1', null), { ...first, id: 2, methodChosen: 'vocab_spaced' }], '2026-10-25T03:00:00.000Z', ['vocab-pilot-1'])
    expect(v.vocab.skipped).toBe(1)
    expect(v.vocab.latest!.id).toBe(2)
    expect(v.vocab.basicsMethod).toMatchObject({ id: 'vocab_spaced', label: '낱말 간격 복습' })
    expect(shortChecksView([row(1, '2026-10-19', 'vocab-pilot-1', null)], '2026-10-25T03:00:00.000Z', ['vocab-pilot-1']).vocab.latest).toBeNull()
    expect(shortChecksView(null, '2026-10-25T03:00:00.000Z', ['vocab-pilot-1']).available).toBe(false)
  })
})

describe('방법의 근거 수준', () => {
  it('출처 미대조 · 관행 · 가정은 화면에서 같은 말로 묶는다 — 「아직 검증되지 않은 방법」', () => {
    expect((['unchecked_source', 'practice', 'assumption'] as const).map(evidenceText)).toEqual(['아직 검증되지 않은 방법', '아직 검증되지 않은 방법', '아직 검증되지 않은 방법'])
    expect(VOCAB_METHODS.map((m) => [m.id, m.evidence])).toEqual([['vocab_spaced', 'unchecked_source']])
    // 원문 대조가 끝나기 전에는 「연구 근거가 있는 방법」 이라고 말하는 방법이 없다
    expect(VOCAB_METHODS.some((m) => evidenceText(m.evidence) !== '아직 검증되지 않은 방법')).toBe(false)
  })
})

describe('짧은 확인의 결과는 1층에 영향이 없다 · 금지 표현 0', () => {
  const dir = path.resolve(__dirname, '..')
  const code = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8')
  it('지도 계산(칸 상태 · 채울 칸 · 계획 배분 · 전망 · 화면 한 벌 · 기록 로더)은 짧은 확인을 읽지 않는다', () => {
    for (const f of ['cells.ts', 'gap.ts', 'check.ts', 'plan.ts', 'compose.ts', 'load.ts', 'input-only.ts', 'explain.ts']) expect(code(f), f).not.toMatch(/vocab-check|check-server|check-material|csat_goal_short_check|ShortChecksView/)
    // 저장 표를 읽고 쓰는 곳은 짧은 확인 서버 한 곳이다
    expect(code('check-server.ts').match(/from\('csat_goal_short_check'\)/g)!.length).toBeGreaterThan(0)
    expect(code('server.ts')).not.toMatch(/from\('csat_goal_short_check'\)/)
  })
  it('고른 방법이 바꾸는 것은 계획의 기초 줄뿐이다(칸 줄 · 방법은 그대로 넘긴다)', () => {
    expect(code('server.ts')).toMatch(/insertPlan\(db, userId, now, \{ choices: data\.plan\.choices, dailyBasics: true, mode: 'edit' \}/)
  })
  it('결과 문장과 화면에 등급 · 점수 · 사람을 평가하는 말이 없다', () => {
    const banned = /등급|점수|[0-9]+점|실력|약점|취약|수준이 낮|수준이에요|못하는|부족한 학습자|어휘력/
    const strings = code('vocab-check.ts').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).join('\n')
    expect(strings.match(banned)?.[0] ?? null).toBeNull()
    const screen = fs.readFileSync(path.resolve(dir, '../../../../components/csat/goal/GoalReachScreen.tsx'), 'utf8')
    const block = screen.slice(screen.indexOf('function VocabFacts('))
    expect(block.match(banned)?.[0] ?? null).toBeNull()
    expect(block).toMatch(/시험이 아니에요\. 여기 결과는 지도 · 채울 칸 · 도달 전망에 넣지 않고/)
    // 실제 결과 문장에도 없다
    const says = vocabSays(scoreVocab(keys, answersOf({ c1k: 1 })).result)
    expect(JSON.stringify(says).match(banned)?.[0] ?? null).toBeNull()
  })
})
