// apps/web/src/lib/csat/map/v5/__tests__/preswitch.test.ts
// 켜기 전 고친 것(S14)을 고정한다. 시각 · DB 없음.
//   · 응답지 중복 저장 방지 — 같은 회차 · 같은 날짜의 기록이 있으면 새로 만들지 않는다 · 다른 날짜는 따로 들어간다
//   · 분석 이벤트 9개 — 속성에 정오 · 점수 · 등급 · 칸 · 회차 · 낱말이 없다
//   · 짧은 확인의 기준별 값 — 고른 기준의 지문에 견준다 · 기준이 다른 결과는 나란히 놓지 않는다
//   · 지금 기준의 지도에도 「난도 정보가 없어 세지 않은 문항」

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { estimateKnownShare, READING_REQUIRED_BY_BASIS, readingSpeedFact, VOCAB_STRATA, VOCAB_WEIGHTS } from '../../../check-tools/compute'
import { composeGoalReach } from '../compose'
import { blankNumbers, reviewGroups, sameSheets } from '../sheet-input'
import { speedCompare, speedSays, type SpeedResult } from '../speed-check'
import { CHECK_BASIS, vocabCompare, vocabResultOf, vocabSays } from '../vocab-check'
import { base, items, listening, rec } from './bases.fixtures'

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, rel), 'utf8')
const SCREEN = read('../../../../../components/csat/goal/GoalReachScreen.tsx')
const RUNNER = read('../../../../../components/csat/goal/BankLessonRunner.tsx')

describe('응답지 중복 저장 방지(§1-1)', () => {
  const KEY = '514323434251511231154125423324225434434125533'
  const answers = (key: string) => Object.fromEntries([...key].map((d, i) => [i + 1, d === '0' ? null : Number(d)])) as Record<number, number | null>
  const rows = (id: string, key: string) => [...key].flatMap((d, i) => (d === '0' ? [] : [{ sessionId: id, no: i + 1, chosen: Number(d) }]))
  it('같은 답이면 다른 문항 0 · 답이 다르면 다른 문항 수 · 딸린 정보가 저장됐는지', () => {
    const other = '1' + KEY.slice(1, 44) + '1'
    const out = sameSheets([{ id: 's1', enteredAt: '2026-11-10T01:00:00Z' }, { id: 's2', enteredAt: '2026-11-10T02:00:00Z' }], [...rows('s1', KEY), ...rows('s2', other)], answers(KEY), new Set(['s2']))
    expect(out).toEqual([{ sessionId: 's1', enteredAt: '2026-11-10T01:00:00Z', differing: 0, metaSaved: false }, { sessionId: 's2', enteredAt: '2026-11-10T02:00:00Z', differing: 2, metaSaved: true }])
  })
  it('답을 적지 않은 문항(응답 행이 없거나 null)은 같은 「답 없음」 으로 본다 — 독해만 넣은 응답지도 같게 견준다', () => {
    const reading = '0'.repeat(17) + KEY.slice(17)
    expect(sameSheets([{ id: 's1', enteredAt: 'x' }], rows('s1', reading), answers(reading), new Set())[0].differing).toBe(0)
    expect(sameSheets([{ id: 's1', enteredAt: 'x' }], rows('s1', KEY), answers(reading), new Set())[0].differing).toBe(17)
  })
  it('서버는 같은 학습자 · 같은 회차 · 같은 날짜로만 찾는다 — 다른 날 다시 본 것은 걸리지 않는다', () => {
    const server = read('../server.ts')
    const fn = server.slice(server.indexOf('export async function precheckSheet'), server.indexOf('/** 기준 고르기'))
    expect(fn).toContain(".eq('user_id', userId).eq('exam_id', b.examId).eq('taken_at', b.takenAt)")
    // 본인이 고른 답만 읽는다 — 정오 · 점수 칸을 읽지 않는다
    expect(fn).toContain(".select('session_id, item_no, chosen_option')")
    expect(fn).not.toMatch(/is_correct|raw_score|grade/)
  })
  it('화면은 저장 전에 그 확인을 먼저 하고, 기록이 있으면 새로 만들지 않는다 · 같은 내용의 재시도는 같은 요청 키', () => {
    // S53 부터 세 걸음은 sheet-input 의 sendSheet 가 한다(순서 · 같은 요청 키는 goal-s53-sheet-retry 가 실제로 돌려 본다)
    const save = SCREEN.slice(SCREEN.indexOf('const save = (skip'), SCREEN.indexOf('const fixMeta'))
    expect(save).toContain("if (out.kind === 'same') { setAsk({ kind: 'same', existing: out.existing }); return }")
    const send = read('../sheet-input.ts')
    const fn = send.slice(send.indexOf('export async function sendSheet'))
    expect(fn.indexOf("action: 'sheet_precheck'")).toBeGreaterThan(0)
    expect(fn.indexOf("action: 'sheet_precheck'")).toBeLessThan(fn.indexOf("'/api/csat/diagnosis/sessions'"))
    expect(fn).toContain("if (pre.existing && pre.existing.length > 0) return { kind: 'same', existing: pre.existing }")
    expect(send).toContain('if (sent.current?.sig !== sig) sent.current = { sig, key: newKey() }')
    expect(fn).toContain('clientKey: cur.key')
    expect(SCREEN).toContain('이미 넣은 기록이에요 — 고칠까요?')
    // 고치기 = 딸린 정보만. 넣어 둔 답은 바꾸지 않고, 기록을 지우지도 않는다
    const fix = SCREEN.slice(SCREEN.indexOf('const fixMeta'), SCREEN.indexOf('const submit = (e: FormEvent)', SCREEN.indexOf('const fixMeta')))
    expect(fix).toContain("action: 'record_meta', sessionId")
    expect(fix).not.toMatch(/diagnosis\/sessions|DELETE/)
  })
  it('기존 시험 기록 API 의 본문 모양은 그대로다(v4 와 함께 쓴다 · S53 부터 보내기는 sheet-input 의 sendSheet)', () => {
    expect(read('../sheet-input.ts')).toContain("await post({ examId: s.examId, mode: 'live', takenAt: s.takenAt, clientKey: cur.key, choices: s.choices, flags: s.flags }, '/api/csat/diagnosis/sessions')")
    expect(SCREEN).toContain('sendSheet((b, url) => post(b, url), sent, { examId, takenAt, choices: all, flags, meta: metaOf() }, uuid)')
  })
})

describe('자리 밀림 방지(§1-6)', () => {
  it('다섯 문항씩 끊어 다시 보여 준다 — 답 없음은 「–」', () => {
    const c = { 1: 3, 2: 1, 3: null, 4: 5, 5: 2, 6: 4, 45: 1 }
    const g = reviewGroups(c, 1)
    expect(g).toHaveLength(9)
    expect(g[0]).toEqual({ from: 1, to: 5, text: '3 1 – 5 2', blank: 1 })
    expect(g[8]).toEqual({ from: 41, to: 45, text: '– – – – 1', blank: 4 })
    expect(reviewGroups(c, 18).map((x) => [x.from, x.to])).toEqual([[18, 22], [23, 27], [28, 32], [33, 37], [38, 42], [43, 45]])
  })
  it('답을 넣지 않은 문항 번호 — 저장 전에 한 번 더 묻는다', () => {
    expect(blankNumbers({ 18: 1, 19: null, 20: 2 }, 18, 21)).toEqual([19, 21])
    expect(SCREEN).toContain("if (blank.length > 0 && !skip.blank) { setAsk({ kind: 'blank', numbers: blank }); return }")
    expect(SCREEN).toContain('data-testid="sheet-review"')
  })
})

describe('분석 이벤트 9개(§1-4)', () => {
  const src = read('../../../../analytics/events.ts')
  const NINE = ['csat_goal_basis_chosen', 'csat_goal_target_set', 'csat_goal_sheet_saved', 'csat_goal_plan_saved', 'csat_goal_plan_kept', 'csat_goal_check_resolved', 'csat_goal_short_check_started', 'csat_goal_short_check_ended', 'csat_goal_short_check_method']
  // S25 교재 은행 셋 — DB 허용 목록은 20261118131000_funnel_events_csat_goal_bank.sql(개발 DB 적용 · S41)
  const BANK = ['csat_goal_bank_product_added', 'csat_goal_bank_lesson_started', 'csat_goal_bank_lesson_finished']
  const NAMES = [...NINE, ...BANK]
  const decl = (name: string) => { const m = new RegExp(`\\{ name: '${name}'; props: \\{([^}]*)\\} \\}`).exec(src); if (!m) throw new Error(`${name} 선언 없음`); return m[1] }
  it('아홉 개가 형 · 등록부 · DB 마이그레이션 세 곳에 같은 이름으로 있다', () => {
    const sql = read('../../../../../../../../supabase/migrations/20261115181000_funnel_events_csat_goal.sql')
    expect((src.match(/name: 'csat_goal_[a-z_]+'/g) ?? []).map((x) => x.slice(7, -1)).sort()).toEqual([...NAMES].sort())
    const pending = read('../../../../../../../../supabase/migrations/20261118131000_funnel_events_csat_goal_bank.sql')
    for (const n of NAMES) { expect(src, n).toContain(`  ${n}: true,`); expect(NINE.includes(n) ? sql : pending, n).toContain(`'${n}'`) }
  })
  it('속성은 숫자 · 불리언 · 닫힌 열거형만 — 자유 문자열이 없다', () => {
    for (const n of NAMES) for (const part of decl(n).split(';').map((x) => x.trim()).filter(Boolean)) {
      const type = part.slice(part.indexOf(':') + 1).trim()
      expect(type === 'number' || type === 'boolean' || /^'[a-z0-9_]+'( \| '[a-z0-9_]+')*$/.test(type), `${n} · ${part}`).toBe(true)
    }
  })
  it('속성에 정오 · 점수 · 등급 · 칸 · 회차 · 낱말이 없다 — 누가 무엇을 틀렸는지는 이벤트로 나가지 않는다', () => {
    const ALLOWED = new Set(['basis', 'first', 'from_suggestion', 'weeks_left', 'weekly_hours', 'scope', 'answered', 'marks_asked', 'bulk_used', 'exam_matches_basis', 'kind', 'lines', 'excluded', 'weeks', 'daily_basics', 'outcome', 'choice', 'tool', 'repeat', 'from_cell', 'how', 'evidence', 'lessons_per_week', 'questions', 'explanation_opened'])
    const keys = NAMES.flatMap((n) => decl(n).split(';').map((x) => x.trim().split(':')[0]).filter(Boolean))
    for (const k of keys) { expect(ALLOWED.has(k), k).toBe(true); expect(k, k).not.toMatch(/correct|wrong|score|grade|^cells?$|cell_id|exam_id|^exam$|word|item|rate|wpm|^answers?$/) }
    // 화면에서 보내는 곳도 그 이름들뿐이다
    const sent = [...(SCREEN + RUNNER).matchAll(/track\(\{ name: '(csat_goal_[a-z_]+)'/g)].map((m) => m[1])
    expect([...new Set(sent)].sort()).toEqual([...NAMES].sort())
  })
})

describe('짧은 확인 — 고른 기준의 값(§1-5)', () => {
  const tally = VOCAB_STRATA.map((s) => ({ stratum: s.id, asked: 6, correct: 4, dontKnow: 1 }))
  const fact = estimateKnownShare(tally, 4)
  it('층별 수는 A 가 센 값 그대로 · 추정과 비중은 고른 기준의 가중치로', () => {
    const kice = vocabResultOf(fact), g1 = vocabResultOf(fact, 'g1')
    expect(kice.estimate).toBe(fact)
    expect(g1.perStratum).toEqual(kice.perStratum)
    expect(g1.perStratum[0]).toEqual({ stratum: VOCAB_STRATA[0].id, asked: 6, correct: 4, dontKnow: 1 })
    expect(g1.estimate.basis).toBe('hakpyeong_g1')
    expect(g1.estimate).toEqual(estimateKnownShare(tally, 4, 'hakpyeong_g1'))
    for (const s of g1.estimate.perStratum) expect(s.weight, s.stratum).toBe(VOCAB_WEIGHTS.hakpyeong_g1[s.stratum])
    expect(CHECK_BASIS).toEqual({ g1: 'hakpyeong_g1', g2: 'hakpyeong_g2', kice3: 'kice' })
  })
  it('문장도 그 기준의 지문으로 말한다 — 사람의 수준이 아니라 이번 확인을 주어로', () => {
    const g1 = vocabSays(vocabResultOf(fact, 'g1')), kice = vocabSays(vocabResultOf(fact))
    expect(g1.strata.every((s) => s.text.includes('이 대역은 고1 학력평가 독해 지문 낱말의'))).toBe(true)
    expect(kice.strata.every((s) => s.text.includes('이 대역은 평가원 독해 지문 낱말의'))).toBe(true)
    expect(g1.range).toMatch(/^이번에 고른 낱말 36개로 어림하면, 고1 학력평가 독해 지문의 낱말 가운데 약 \d+~\d+%에 해당해요\./)
    expect(g1.range).not.toMatch(/뜻을 아는 것은/)
    // 앞선 결과(기준이 적혀 있지 않다)는 평가원 지문에 견준 것으로 읽는다
    const old = { ...vocabResultOf(fact), basis: undefined }
    expect(vocabSays(old).range).toContain('평가원 독해 지문')
  })
  it('기준이 다른 결과끼리는 나란히 놓지 않는다(환산 없음)', () => {
    const pair = (basis: 'g1' | 'kice3') => ({ result: vocabResultOf(fact, basis), setId: 'vocab-set-1', materialRev: 'r' })
    expect(vocabCompare(pair('kice3'), pair('g1'))).toMatchObject({ comparable: false, rows: [] })
    expect(vocabCompare(pair('g1'), pair('g1')).comparable).toBe(true)
  })
  const speed = (basis?: 'g1' | 'g2' | 'kice3'): SpeedResult => ({ kind: 'speed', basis, fact: readingSpeedFact([{ words: 160, seconds: 80, questions: 4, correct: 4 }, { words: 160, seconds: 70, questions: 4, correct: 4 }]), passages: [] })
  it('읽기 속도의 필요 속도는 고른 기준의 값 — 고1 · 고2 는 회차마다 폭이 넓어 범위로', () => {
    expect(speedSays(speed('kice3')).required).toBe('수능 독해 지문을 시간 안에 한 번 읽으려면 약 100낱말, 생각할 시간까지 두려면 약 160~180낱말이 필요해요(독해 45분 · 읽기 60% 라는 가정).')
    expect(speedSays(speed()).required).toBe(speedSays(speed('kice3')).required)
    const q = READING_REQUIRED_BY_BASIS.hakpyeong_g1
    expect([q.wpmReadOnce.min, q.wpmReadOnce.max, q.wpmRead60Think40.min, q.wpmRead60Think40.max]).toEqual([79, 102, 131, 170])
    expect(speedSays(speed('g1')).required).toBe('고1 학력평가 독해 지문을 시간 안에 한 번 읽으려면 약 80~100낱말, 생각할 시간까지 두려면 약 130~170낱말이 필요해요(독해 45분 · 읽기 60% 라는 가정 · 회차마다 지문 길이가 달라 범위로 말해요).')
    expect(speedSays(speed('g2')).required).toContain('고2 학력평가 독해 지문을')
  })
  it('고1 기준인데 고1 에 맞춰 쓴 글이 없으면 그렇다고 말한다 · 고1 묶음이 생기면 그것을 먼저 쓴다', () => {
    expect(speedSays(speed('g1'), 'speed-set-1').notes).toContain('이 글은 고1 시험 지문보다 조금 길어요.')
    expect(speedSays(speed('g1'), 'speed-set-g1-1').notes).not.toContain('이 글은 고1 시험 지문보다 조금 길어요.')
    expect(speedSays(speed('g2'), 'speed-set-1').notes.join(' ')).not.toContain('고1 시험 지문')
    // 그 기준의 묶음을 고르는 것은 트랙 A 의 listCheckSets(basis) — 여기서는 고른 기준을 넘기기만 한다
    expect(read('../check-server.ts')).toContain('await listCheckSets(db, tool, CHECK_BASIS[basis])')
    expect(speedCompare({ result: speed('g1'), setId: 'a', materialRev: 'r' }, { result: speed('kice3'), setId: 'b', materialRev: 'r' }).comparable).toBe(false)
  })
  it('기준은 서버가 읽는다(화면이 보낸 값을 쓰지 않는다) · 「평가원 지문 기준으로 말해요」 안내는 없다', () => {
    const route = read('../../../../../app/api/csat/goal-reach/route.ts')
    expect(route).toContain('submitCheck(ctx.db, ctx.userId, body, now, await loadCurrentBasis(ctx.db, ctx.userId))')
    expect(read('../check-server.ts')).not.toMatch(/raw\.basis/)
    expect(SCREEN).not.toContain('지문으로 잰 값은 아직 없어서')
  })
})

describe('지금 기준의 지도에도 세지 않은 문항 수(§1-3)', () => {
  it('고1 · 고2 기준 — 난도 정보가 없어 세지 않은 문항 수가 화면 한 벌에 실린다 · 고3 · 수능 기준은 0', () => {
    const g1 = rec('a1', '2026-10-13', 'g1', [items('R3-D2', 4, 0, 'a1'), listening(4, 0, 'a', 1)])
    expect(composeGoalReach(base({ basis: 'g1', records: [g1], noLevel: { g1: 3, g2: 9 } })).noLevel).toBe(3)
    expect(composeGoalReach(base({ basis: 'g1', records: [], noLevel: { g1: 2 } })).noLevel).toBe(2)
    expect(composeGoalReach(base({ basis: 'kice3', records: [g1], noLevel: { g1: 3 } })).noLevel).toBe(0)
    expect(SCREEN).toContain('data-testid="no-level-note"')
  })
})
