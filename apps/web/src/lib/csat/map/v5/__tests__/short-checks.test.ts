// apps/web/src/lib/csat/map/v5/__tests__/short-checks.test.ts
// 「짧은 확인」 — 어휘 확인 · 읽기 속도 확인(S10 · S11)의 완료 기준을 고정한다. 시각은 전부 주입.
//   · 재료 · 채점은 트랙 A 의 서버 함수를 거친다(재료 표를 직접 읽지 않는다 · 사본 파일 없음)
//   · 결과는 기준에 견준 사실과 폭으로만 말한다 · 1층(칸 상태 · 채울 칸 · 전망)에 영향이 없다 · 평가하는 말이 없다
//   · 다시 할 때 아직 하지 않은 묶음이 먼저 · 앞 결과와 나란히(평가하지 않는다)
//   · 방법의 근거 표기는 둘 — 「연구에서 효과가 확인된 방법」(한계 한 줄과 함께) · 「아직 검증되지 않은 방법」

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { estimateKnownShare, readingSpeedFact, VOCAB_STRATA } from '../../../check-tools/compute'
import { canonicalSetId, doneSetIds, METHODS_OF, shortChecksView, type ShortCheckRow } from '../check-view'
import { SPEED_METHODS, speedCompare, speedOutcomes, speedSays, type SpeedPassageInput, type SpeedResult } from '../speed-check'
import { DONT_KNOW, evidenceLimit, evidenceText, pickCheckSet, stratumOfRef, UNVERIFIED_NOTE, VOCAB_METHODS, vocabCompare, vocabResultOf, vocabSays, type CheckLine, type VocabResult } from '../vocab-check'

const SIZE = { c1k: 6, b2k: 8, b3k: 8, b4k: 5, b5k: 4, b6_10k: 5 } as const
/** A 의 채점 결과 모양(문항별 줄 + 추정)을 만든다 — 대역마다 right 개 맞힘 · dontKnow 개 「모르겠어요」 · 나머지 틀림 */
function vocab(right: Partial<Record<keyof typeof SIZE, number>>, dontKnow: Partial<Record<keyof typeof SIZE, number>> = {}, skip: (keyof typeof SIZE)[] = []): VocabResult {
  const lines: CheckLine[] = []
  for (const s of VOCAB_STRATA) {
    if (skip.includes(s.id)) continue
    for (let i = 1; i <= SIZE[s.id]; i++) {
      const ok = i <= (right[s.id] ?? 0), dk = !ok && i <= (right[s.id] ?? 0) + (dontKnow[s.id] ?? 0)
      lines.push({ ref: `vc|${s.id}|w${i}`, choice: dk ? DONT_KNOW : ok ? 1 : 2, correct: ok })
    }
  }
  const tally = VOCAB_STRATA.filter((s) => !skip.includes(s.id)).map((s) => ({ stratum: s.id, asked: SIZE[s.id], correct: right[s.id] ?? 0, dontKnow: dontKnow[s.id] ?? 0 }))
  return vocabResultOf(lines, estimateKnownShare(tally, 4))
}
const ALL = { c1k: 6, b2k: 8, b3k: 8, b4k: 5, b5k: 4, b6_10k: 5 }
/** 읽기 속도 결과 — 글마다 [낱말 수, 초, 맞게 가린 진술 수, 화면을 벗어났는가] */
function speed(passages: [number, number, number, boolean?][]): SpeedResult {
  const inputs: SpeedPassageInput[] = passages.map(([, sec, , away], i) => ({ ref: `rs|p${i + 1}`, seconds: sec, statements: [true, false, true, false], away: away === true }))
  const lines: CheckLine[] = passages.flatMap(([, , right, away], i) => (away ? [] : [1, 2, 3, 4].map((n) => ({ ref: `rs|p${i + 1}#${n}`, choice: 1, correct: n <= right }))))
  const fact = readingSpeedFact(passages.filter((p) => !p[3]).map(([words, seconds, correct]) => ({ words, seconds, questions: 4, correct })))
  return { kind: 'speed', fact, passages: speedOutcomes(inputs, lines) }
}
const row = (id: number, tool: string, day: string, setId: string, result: VocabResult | SpeedResult | null, extra: Partial<ShortCheckRow> = {}): ShortCheckRow => ({ id, tool, materialRev: 'check-kice-20261115', setId, cell: null, takenAt: `${day}T03:00:00.000Z`, enteredAt: `${day}T03:05:00.000Z`, skipped: result === null, result, methodChosen: null, ...extra })
const SETS = { vocab_check: ['vocab-set-1', 'vocab-set-2', 'vocab-set-3'], speed_check: ['speed-set-1', 'speed-set-2'] }

describe('재료와 채점은 트랙 A 의 서버 함수를 거친다', () => {
  const server = fs.readFileSync(path.resolve(__dirname, '../check-server.ts'), 'utf8')
  it('재료 표를 직접 읽지 않고 listCheckSets · loadCheckSet · gradeCheck 만 부른다 · 사본 파일은 없다', () => {
    expect(server).toMatch(/import \{ gradeCheck, listCheckSets, loadCheckSet \} from '\.\.\/\.\.\/check-tools\/server'/)
    expect(server).not.toMatch(/csat_check_material|check-material|vocab-pilot/)
    expect(fs.existsSync(path.resolve(__dirname, '../check-material'))).toBe(false)
    expect(server).toMatch(/^import 'server-only'$/m)
  })
  it('채점은 서버가 한다 — 화면이 보낸 정오 · 계산을 받지 않고, 재료 조회 실패를 「없음」 으로 삼키지 않는다', () => {
    expect(server).toMatch(/await gradeCheck\(db, \{ tool, setId, responses: set\.value\.items\.map/)
    expect(server).not.toMatch(/raw\.(result|correct|lines|fact)\b/)
    expect(server.match(/throw new Error\('짧은 확인 재료 조회 실패'\)/g)!.length).toBeGreaterThanOrEqual(3)
  })
  it('빈도대별 개수는 채점 줄에서 센다(문항 번호의 빈도대) — 모양이 다른 번호는 세지 않는다', () => {
    expect([stratumOfRef('vc|b3k|giant'), stratumOfRef('vc|zz|x'), stratumOfRef('giant')]).toEqual(['b3k', null, null])
    const r = vocab({ c1k: 6, b2k: 7, b3k: 5 }, { b3k: 2, b6_10k: 5 })
    expect(r.perStratum.find((s) => s.stratum === 'b3k')).toEqual({ stratum: 'b3k', asked: 8, correct: 5, dontKnow: 2 })
    expect(r.perStratum.find((s) => s.stratum === 'b6_10k')).toEqual({ stratum: 'b6_10k', asked: 5, correct: 0, dontKnow: 5 })
  })
})

describe('어휘 확인 — 결과를 말하는 방식', () => {
  it('빈도대별 사실이 주된 결과다', () => {
    const says = vocabSays(vocab({ c1k: 6, b2k: 7, b3k: 5, b4k: 2, b5k: 1, b6_10k: 0 }, { b3k: 2 }))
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
    const says = vocabSays(vocab(ALL))
    expect(says.range).toMatch(/^평가원 독해 지문의 낱말 가운데 뜻을 아는 것은 약 \d+~\d+% 사이로 봐요\. 36개로 본 것이라 폭이 넓고, 한 숫자로는 말할 수 없어요\.$/)
    const [lo, hi] = says.range!.match(/(\d+)~(\d+)%/)!.slice(1).map(Number)
    expect(hi - lo).toBeGreaterThanOrEqual(5)
    expect(says.reference).toContain('이 시험에서 확인된 값이 아니에요')
    expect(JSON.stringify(says)).not.toMatch(/못 미쳐|넘었어요|도달|미달/)
    expect(vocabSays(vocab(ALL, {}, ['b5k'])).range).toBeNull() // 문항이 없는 대역이 있으면 범위를 말하지 않는다
  })
})

describe('읽기 속도 확인 — 결과를 말하는 방식', () => {
  it('진술 4개를 모두 맞게 가린 글만으로 속도를 말하고, 필요한 속도는 가정과 함께 나란히 놓는다', () => {
    const says = speedSays(speed([[163, 80, 4], [163, 70, 4]]))
    expect(says.speed).toBe('이 글들을 분당 약 130단어로 읽었어요.')
    expect(says.none).toBeNull()
    expect(says.required).toBe('수능 독해 지문을 시간 안에 한 번 읽으려면 약 100단어, 생각할 시간까지 두려면 약 160~180단어가 필요해요(독해 45분 · 읽기 60% 라는 가정).')
    expect(says.notes).toEqual(['글 2개로 잰 값이라 폭이 넓어요(글마다 분당 122~140단어).', '새로 쓴 글이라 실제 수능 지문과 꼭 같지 않아요. 글 속의 사람 · 이름 · 수치는 지어낸 예예요.'])
    // 빠르다 · 느리다고 평가하지 않는다 — 필요한 속도와 견준 말이 없다
    expect(JSON.stringify(says)).not.toMatch(/느려|느립|빨라요|빠릅|모자라|부족|못 미|충분|넘어요/)
  })
  it('한 글만 쓸 수 있으면 그 글만으로 · 쓰지 않은 글은 까닭을 말한다(진술을 다 못 가림 · 화면을 벗어남)', () => {
    const one = speedSays(speed([[163, 80, 4], [163, 70, 3]]))
    expect(one.speed).toBe('이 글을 분당 약 122단어로 읽었어요.')
    expect(one.notes).toEqual(['글 하나로 잰 값이라 폭이 넓어요.', '새로 쓴 글이라 실제 수능 지문과 꼭 같지 않아요. 글 속의 사람 · 이름 · 수치는 지어낸 예예요.', '진술 4개를 다 맞게 가리지 못한 글 1개는 쓰지 않았어요 — 끝까지 읽은 글만 속도에 써요.'])
    const away = speed([[163, 80, 4], [163, 20, 4, true]])
    expect(away.passages[1]).toMatchObject({ away: true, seconds: null })
    expect(speedSays(away).notes).toContain('읽는 동안 화면을 벗어난 글 1개는 쓰지 않았어요.')
    expect(speedSays(away).speed).toBe('이 글을 분당 약 122단어로 읽었어요.')
  })
  it('둘 다 못 쓰면 속도를 말하지 않는다 — 「다시 해 볼 수 있어요」', () => {
    const none = speedSays(speed([[163, 80, 3], [163, 70, 2]]))
    expect([none.speed, none.none]).toEqual([null, '이번에는 속도를 말할 수 없어요 — 다시 해 볼 수 있어요.'])
    expect(none.notes.some((n) => n.includes('폭이 넓어요'))).toBe(false)
    expect(speedSays(speed([[163, 80, 4, true], [163, 70, 4, true]])).none).not.toBeNull()
    // 오래 멈춘 글(분당 30단어 미만) · 넘긴 글(분당 600단어 초과)은 진술을 다 맞혀도 쓰지 않고, 그렇다고 말한다
    const paused = speedSays(speed([[163, 80, 4], [163, 900, 4]]))
    expect(paused.speed).toBe('이 글을 분당 약 122단어로 읽었어요.')
    expect(paused.notes).toContain('읽은 시간이 너무 길거나 짧은 글 1개는 쓰지 않았어요(오래 멈췄거나 읽지 않고 넘긴 것으로 봐요).')
    expect(speedSays(speed([[163, 5, 4], [163, 4, 4]])).none).not.toBeNull()
  })
})

describe('다시 할 때 — 아직 하지 않은 묶음이 먼저 · 앞 결과와 나란히', () => {
  it('묶음 고르기', () => {
    expect(pickCheckSet(SETS.vocab_check, [])).toEqual({ setId: 'vocab-set-1', repeat: false })
    expect(pickCheckSet(SETS.vocab_check, ['vocab-set-1'])).toEqual({ setId: 'vocab-set-2', repeat: false })
    expect(pickCheckSet(SETS.vocab_check, ['vocab-set-1', 'vocab-set-2', 'vocab-set-3'])).toEqual({ setId: 'vocab-set-1', repeat: true })
    expect(pickCheckSet(SETS.speed_check, ['speed-set-1'])).toEqual({ setId: 'speed-set-2', repeat: false })
    expect(pickCheckSet([], [])).toBeNull()
    // 시범 파일 때 저장된 이름은 재료 표의 첫 벌과 같은 문항이다 — 「안 한 묶음」 으로 세지 않는다
    expect(canonicalSetId('vocab-pilot-1')).toBe('vocab-set-1')
    expect(doneSetIds([row(1, 'vocab_check', '2026-10-20', 'vocab-pilot-1', vocab(ALL))], 'vocab_check')).toEqual(['vocab-set-1'])
  })
  it('어휘 — 2주 뒤 권하고, 다른 낱말 묶음으로 한 두 번의 사실을 나란히 놓는다', () => {
    const first = row(1, 'vocab_check', '2026-10-20', 'vocab-set-1', vocab({ ...ALL, b3k: 4, b4k: 1 }))
    const v1 = shortChecksView([first], '2026-10-25T03:00:00.000Z', SETS).vocab
    expect([v1.recheckOn, v1.recheckDue, v1.freshSetLeft, v1.prior]).toEqual(['2026-11-03', false, true, null])
    expect(shortChecksView([first], '2026-11-03T03:00:00.000Z', SETS).vocab.recheckDue).toBe(true)
    const second = row(2, 'vocab_check', '2026-11-04', 'vocab-set-2', vocab({ ...ALL, b3k: 6, b4k: 3 }))
    const v2 = shortChecksView([first, second], '2026-11-05T03:00:00.000Z', SETS).vocab
    expect([v2.prior!.setId, v2.latest!.setId]).toEqual(['vocab-set-1', 'vocab-set-2'])
    expect(v2.compare!.rows.find((r) => r.key === 'b3k')).toMatchObject({ before: '8개 중 4개', after: '8개 중 6개' })
    expect(v2.compare!.rows.at(-1)!.label).toBe('지문 낱말 중 아는 것(범위)')
    expect(v2.compare!.note).toBe('다른 낱말 묶음으로 다시 한 것이에요. 두 범위가 겹치면 달라졌다고 말하기 어려워요.')
    expect(JSON.stringify(v2.compare)).not.toMatch(/늘었|올랐|좋아졌|나아졌|떨어졌/)
    expect(vocabCompare({ result: first.result as VocabResult, setId: 'x', materialRev: 'r1' }, { result: second.result as VocabResult, setId: 'x', materialRev: 'r1' }).note).toContain('기억해서 맞힌 것이 섞였을 수 있어요')
    expect(vocabCompare({ result: first.result as VocabResult, setId: 'x', materialRev: 'r1' }, { result: second.result as VocabResult, setId: 'y', materialRev: 'r2' })).toMatchObject({ comparable: false, rows: [] })
  })
  it('읽기 속도 — 다른 글로 다시 잰 두 번을 나란히 놓고, 작은 차이는 달라졌다고 말하지 않는다', () => {
    const a = row(1, 'speed_check', '2026-10-20', 'speed-set-1', speed([[163, 80, 4], [163, 70, 4]]))
    const b = row(2, 'speed_check', '2026-11-04', 'speed-set-2', speed([[159, 66, 4], [163, 70, 3]]))
    const v = shortChecksView([a, b], '2026-11-05T03:00:00.000Z', SETS).speed
    expect(v.compare!.rows).toEqual([{ key: 'wpm', label: '읽은 속도', before: '분당 약 130단어', after: '분당 약 145단어' }, { key: 'used', label: '속도에 쓴 글', before: '2개 / 2개', after: '1개 / 2개' }])
    expect(v.compare!.note).toContain('두 벌의 글 수준이 꼭 같지 않고')
    expect(v.freshSetLeft).toBe(false)
    expect(speedCompare({ result: a.result as SpeedResult, setId: 's', materialRev: 'r' }, { result: b.result as SpeedResult, setId: 's', materialRev: 'r' }).note).toContain('내용을 기억해서')
    expect(JSON.stringify(v.compare)).not.toMatch(/빨라졌어요|늘었|좋아졌|나아졌/)
  })
  it('건너뛴 것은 결과가 아니다 · 도구끼리 섞이지 않는다 · 표를 못 읽으면 도구를 열지 않는다', () => {
    const rows = [row(1, 'vocab_check', '2026-10-19', 'vocab-set-1', null), row(2, 'vocab_check', '2026-10-20', 'vocab-set-1', vocab(ALL), { methodChosen: 'vocab_spaced' }), row(3, 'speed_check', '2026-10-21', 'speed-set-1', speed([[163, 80, 4]]), { methodChosen: 'timed_reread' })]
    const v = shortChecksView(rows, '2026-10-25T03:00:00.000Z', SETS)
    expect([v.vocab.skipped, v.vocab.latest!.id, v.speed.latest!.id, v.speed.prior]).toEqual([1, 2, 3, null])
    expect(v.basicsMethods.map((m) => m.id)).toEqual(['vocab_spaced', 'timed_reread'])
    expect(v.vocab.latest!.says.kind).toBe('vocab')
    expect(v.speed.latest!.says.kind).toBe('speed')
    const none = shortChecksView(null, '2026-10-25T03:00:00.000Z', SETS)
    expect([none.available, none.vocab.latest, none.speed.latest]).toEqual([false, null, null])
  })
})

describe('방법의 근거 표기는 둘이다(S11 §0-5)', () => {
  it('「연구에서 효과가 확인된 방법」 은 원문을 대조한 것뿐 — 지금은 낱말 간격 복습(뜻을 가리고 떠올리기)', () => {
    expect([evidenceText('verified'), evidenceText('unverified')]).toEqual(['연구에서 효과가 확인된 방법', '아직 검증되지 않은 방법'])
    const all = [...METHODS_OF.vocab_check, ...METHODS_OF.speed_check]
    expect(all.filter((m) => m.evidence === 'verified').map((m) => m.id)).toEqual(['vocab_spaced'])
    expect(SPEED_METHODS.map((m) => [m.id, m.evidence])).toEqual([['timed_reread', 'unverified']])
  })
  it('「확인된」 에는 한계 한 줄이 붙는다 — 겨냥하는 것에 대한 근거이고 성적이 오른다는 근거가 아니다', () => {
    expect(evidenceLimit(VOCAB_METHODS[0])).toBe('이 연습이 겨냥하는 것(낱말 기억)에 대한 근거이고, 등급 · 점수가 오른다는 근거는 아니에요')
    expect(evidenceLimit(SPEED_METHODS[0])).toBeNull()
    expect(UNVERIFIED_NOTE).toContain('이 시험에서 효과가 확인되지 않았어요')
    // 화면: 확인된 방법 옆에 한계 줄을 그린다
    const screen = fs.readFileSync(path.resolve(__dirname, '../../../../../components/csat/goal/GoalReachScreen.tsx'), 'utf8')
    expect(screen).toMatch(/const limit = evidenceLimit\(m\)/)
    expect(screen).toMatch(/\{limit && <span[^>]*data-testid="method-evidence-limit">\{limit\}<\/span>\}/)
  })
})

describe('짧은 확인의 결과는 1층에 영향이 없다 · 금지 표현 0', () => {
  const dir = path.resolve(__dirname, '..')
  const code = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8')
  // 「확인된 방법」 의 한계 줄은 지시(S11 §0-5)의 문장 그대로다 — 성적이 오른다는 근거가 아니라고 말하는 줄이라 금지 표현 검사에서 뺀다
  const LIMIT_LINE = /등급 · 점수가 오른다는 근거는 아니에요/g
  const banned = /등급|점수|[0-9]+점|실력|약점|취약|수준이 낮|수준이에요|못하는|부족한 학습자|어휘력|읽기 능력|느려요|느립니다|빨라요/
  it('지도 계산(칸 상태 · 채울 칸 · 계획 배분 · 전망 · 화면 한 벌 · 기록 로더)은 짧은 확인을 읽지 않는다', () => {
    for (const f of ['cells.ts', 'gap.ts', 'check.ts', 'plan.ts', 'compose.ts', 'load.ts', 'input-only.ts', 'explain.ts']) expect(code(f), f).not.toMatch(/vocab-check|speed-check|check-view|check-server|csat_goal_short_check|csat_check_material|ShortChecksView/)
    expect(code('check-server.ts').match(/from\('csat_goal_short_check'\)/g)!.length).toBeGreaterThan(0)
    expect(code('server.ts')).not.toMatch(/from\('csat_goal_short_check'\)/)
  })
  it('고른 방법이 바꾸는 것은 계획의 기초 줄뿐이다 · 고르기 전에 얼마나 밀리는지 미리 계산만 한다(저장 없음)', () => {
    const server = code('server.ts')
    expect(server).toMatch(/insertPlan\(db, userId, now, \{ choices: data\.plan\.choices, dailyBasics: true, mode: 'edit' \}/)
    const preview = server.slice(server.indexOf('export function basicsImpactOf'), server.indexOf('export async function chooseCheckMethod'))
    expect(preview).not.toMatch(/\.insert\(|\.update\(|\.upsert\(|insertPlan|await /)
  })
  it('결과 문장 · 화면에 등급 · 점수 · 사람을 평가하는 말이 없다(한계 줄 한 문장만 예외)', () => {
    for (const f of ['vocab-check.ts', 'speed-check.ts', 'check-view.ts']) {
      const strings = code(f).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).join('\n').replace(LIMIT_LINE, '')
      expect(strings.match(banned)?.[0] ?? null, f).toBeNull()
    }
    const screen = fs.readFileSync(path.resolve(dir, '../../../../components/csat/goal/GoalReachScreen.tsx'), 'utf8')
    const block = screen.slice(screen.indexOf('function CheckFacts(')).split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).join('\n')
    expect(block.match(banned)?.[0] ?? null).toBeNull()
    expect(block).toMatch(/시험이 아니에요\. 여기 결과는 지도 · 채울 칸 · 도달 전망에 넣지 않고/)
    expect(block).toMatch(/평소 시험 볼 때처럼 읽어 주세요 — 빨리 읽기 시험이 아니에요/)
    expect(block).toMatch(/문항은 사람이 아니라 AI 검수만 거쳤어요/)
    // 실제 결과 문장에도 없다
    for (const says of [vocabSays(vocab({ c1k: 1 })), speedSays(speed([[163, 200, 4], [163, 40, 4]])), speedSays(speed([[163, 80, 1]]))]) expect(JSON.stringify(says).match(banned)?.[0] ?? null).toBeNull()
  })
})
