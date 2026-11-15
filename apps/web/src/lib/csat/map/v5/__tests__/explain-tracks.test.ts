// apps/web/src/lib/csat/map/v5/__tests__/explain-tracks.test.ts
// S9 1~3단계의 완료 기준을 고정한다. 시각은 전부 주입.
//   · 표시 없는 문항은 「확실」 로 읽히지 않는다
//   · 문항별 설명 — 응답지 오답(회차 · 문항 · 고른 답)에 묶인 것만 · 건너뜀은 모름 · 칸 상태를 바꾸지 않는다
//   · 다른 기준의 지도(고1 · 고2) — 수능 기준 지도는 그대로(목표 영역은 S12 에서 기준별로 열었다 — bases.test.ts)
//   · 학력평가 듣기는 한 덩어리 칸 — 평가원 듣기 세 과제 칸과 섞지 않는다
//   · 「짧은 확인」 뼈대 — 결과는 기준 대비 사실 + 오차 폭 · 칸 상태에 넣지 않는다

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { sheetMarkOf } from '../../../diagnosis/response-mark'
import type { LearnerRecord, RecordItem, Track } from '../cells'
import { cellMap, lumpStatus } from '../cells'
import { composeGoalReach, type ComposeInput } from '../compose'
import { marginCells, parseCell, type CellId, type Level, type TaskId } from '../definition'
import { explanationSays, explanationsOf, type FollowupAttemptRow, type SheetWrong } from '../explain'
import { trackOfExam } from '../input-only'
import { CHECK_TOOLS, offersShortCheck, ratioRange, recheckDue, recheckOn, resultSays, toolsForCell, type ShortCheckResult } from '../short-check'

const NOW = '2026-11-01T03:00:00.000Z'
const items = (cell: CellId, right: number, wrong: number, tag = ''): RecordItem[] => {
  const p = parseCell(cell)!
  return [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct: boolean, i) => ({ itemId: `${tag}${cell}#${20 + i}`, task: p.task as TaskId, level: p.level as Level, correct, mark: 'none', seenBefore: false }))
}
const listening = (right: number, wrong: number, tag = ''): RecordItem[] => [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct: boolean, i) => ({ itemId: `${tag}#${i + 1}`, task: null, level: null, lump: 'hak_listening', correct, mark: 'none', seenBefore: false }))
const rec = (id: string, day: string, track: Track, parts: RecordItem[][]): LearnerRecord => ({ id, kind: track === 'kice3' ? 'exam' : 'reference', track, takenAt: `${day}T03:00:00.000Z`, enteredAt: `${day}T12:00:00.000Z`, marksAsked: true, items: parts.flat() })
const base = (over: Partial<ComposeInput> = {}): ComposeInput => ({ asOf: NOW, goal: { targetGrade: 3, targetDate: '2026-12-27', weeklyMinutes: 300 }, records: [], scores: [], choices: [], dailyBasics: false, planAsOf: null, methodHistory: {}, exams: [], takenExamIds: [], done: [], decided: [], ...over })
const kice = (id: string, day: string, weak: [CellId, number, number][]) => rec(id, day, 'kice3', [...marginCells(3).filter((c) => !weak.some(([w]) => w === c)).map((c) => items(c, 4, 0, id)), ...weak.map(([c, r, w]) => items(c, r, w, id))])

describe('표시 없는 문항은 「확실」 로 읽히지 않는다(§0-4)', () => {
  it('응답지의 sure 는 표시가 아니다 — 실제로 한 표시만 돌려준다', () => {
    expect(['sure', 'unsure', 'guess', 'timeout', null, undefined, 'x'].map(sheetMarkOf)).toEqual([null, 'unsure', 'guess', 'timeout', null, null, null])
  })
  it('기출분석으로 넘어가는 응답지 표시도 같은 규칙으로 읽는다(저장 값은 덮어쓰지 않는다)', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../../../cause-probe/server.ts'), 'utf8')
    expect(src).toMatch(/return sheetMarkOf\(v\)/)
    expect(src).not.toMatch(/v === 'sure' \|\|/)
  })
})

// ── 문항별 설명 ──
const ans = (item: string, mid: string, choice: number, dx: string | null, extra: Record<string, unknown> = {}, correct = false): FollowupAttemptRow => ({ task_key: 'item-answer', item_ref: item, is_correct: correct, answered_at: '2026-10-21T01:00:00.000Z', client_mutation_id: mid, response: { choice, evidenceSentence: null, origin: dx ? 'exam' : 'app', dxSession: dx, ...extra } })
const probe = (item: string, mid: string, kind: string, ok: boolean, at = '2026-10-21T01:01:00.000Z'): FollowupAttemptRow => ({ task_key: 'cause-probe', item_ref: item, is_correct: ok, answered_at: at, client_mutation_id: null, response: { answerMutation: mid, kind, probe_id: `${item}|${kind}|-`, origin: 'exam', dxSession: 's1', sourceTakenAt: '2026-10-13T03:00:00.000Z', takenAt: at, enteredAt: at } })
const retry = (item: string, mid: string, step: number, ok: boolean): FollowupAttemptRow => ({ task_key: 'cause-retry', item_ref: item, is_correct: ok, answered_at: `2026-10-21T01:0${step + 1}:00.000Z`, client_mutation_id: null, response: { answerMutation: mid, step, origin: 'exam', dxSession: 's1' } })
const wrongs: SheetWrong[] = [
  { sessionId: 's1', itemId: '2024#31', chosen: 2, cell: 'R4-D3', takenAt: '2026-10-13T03:00:00.000Z' },
  { sessionId: 's1', itemId: '2024#33', chosen: 1, cell: 'R4-D3', takenAt: '2026-10-13T03:00:00.000Z' },
  { sessionId: 's1', itemId: '2024#36', chosen: 4, cell: 'R2-D3', takenAt: '2026-10-13T03:00:00.000Z' },
]

describe('문항별 설명 — 기출분석의 오답 따라가기를 응답지 오답에 묶는다', () => {
  it('미니 문항 정오와 「단서 몇 개 뒤에 맞혔는가」 를 사실로 말한다(1 = 단서 없이)', () => {
    expect(explanationSays({ minis: { sentence: { ok: false, probeId: 'a' }, vocab: { ok: true, probeId: 'b' } }, solvedAtStep: 3, lastRetryStep: 3 })).toEqual(['문장 뜻 확인에서 놓쳤어요', '낱말 뜻 확인에서는 맞혔어요', '단서 2개 뒤에 맞혔어요'])
    expect(explanationSays({ minis: {}, solvedAtStep: 1, lastRetryStep: 1 })).toEqual(['단서 없이 다시 골라 맞혔어요'])
    expect(explanationSays({ minis: {}, solvedAtStep: null, lastRetryStep: 4 })).toEqual(['단서 3개까지 보고 다시 골랐지만 맞지 않았어요'])
    expect(explanationSays({ minis: { stem: { ok: true, probeId: 'a' } }, solvedAtStep: null, lastRetryStep: 0 })).toEqual(['발문 확인에서는 맞혔어요'])
  })
  it('회차 · 문항 · 고른 오답이 응답지와 맞는 것만 묶는다 · 건너뜀은 모름 · 분석 화면 안의 판단은 쓰지 않는다', () => {
    const rows = [
      ans('2024#31', 'm31', 2, 's1', { confidence: 'sure' }), probe('2024#31', 'm31', 'sentence', false), retry('2024#31', 'm31', 1, false), retry('2024#31', 'm31', 2, false), retry('2024#31', 'm31', 3, true),
      ans('2024#33', 'm33', 1, 's1', { confidence: 'guess' }), // 따라가기를 하지 않음 — 건너뜀
      ans('2024#36', 'm36', 5, 's1'), probe('2024#36', 'm36', 'vocab', false), // 응답지에서 고른 답(4)과 다르다
      ans('2024#40', 'm40', 3, null), probe('2024#40', 'm40', 'vocab', false), // 분석 화면 안의 판단(app)
      ans('2024#41', 'm41', 3, 's9'), probe('2024#41', 'm41', 'vocab', false), // 내 응답지에 없는 회차
      { ...ans('2024#31', 'x', 2, 's1'), task_key: 'other-task' }, // 다른 과제 키는 무시
    ]
    const out = explanationsOf(rows, wrongs)
    expect(out.map((e) => e.itemRef)).toEqual(['2024#31'])
    expect(out[0]).toMatchObject({ examId: '2024', no: 31, cell: 'R4-D3', dxSession: 's1', wrongChoice: 2, origin: 'exam', solvedAtStep: 3, lastRetryStep: 3, skipped: false, sourceTakenAt: '2026-10-13T03:00:00.000Z', mark: null })
    expect(out[0].says).toEqual(['문장 뜻 확인에서 놓쳤어요', '단서 2개 뒤에 맞혔어요'])
    // 저장된 confidence 가 sure 여도 「확실」 로 읽지 않는다 — 표시 없음(null)
    expect(out[0].mark).toBeNull()
    expect('confidence' in out[0]).toBe(false)
    expect('locus' in out[0].minis).toBe(false)
  })
  it('안내에는 그 칸의 문항에만 붙고, 칸 상태 · 채울 칸은 바뀌지 않는다 · 읽지 못하면 「없음」 이 아니라 오류로 말한다', () => {
    const sheet = kice('e1', '2026-10-13', [['R3-D2', 1, 3], ['R2-D2', 1, 3]])
    const exp = explanationsOf([ans('2024#31', 'm31', 2, 's1'), probe('2024#31', 'm31', 'sentence', false)], [{ ...wrongs[0], cell: 'R3-D2' }])
    const without = composeGoalReach(base({ records: [sheet] }))
    const withExp = composeGoalReach(base({ records: [sheet], explanations: exp }))
    expect(withExp.map).toEqual(without.map)
    expect(withExp.gap).toEqual(without.gap)
    expect(withExp.explain).toEqual({ status: 'ok', total: 1 })
    expect(withExp.guidance.find((g) => g.cell === 'R3-D2')!.itemExplanations.map((e) => e.itemRef)).toEqual(['2024#31'])
    expect(withExp.guidance.find((g) => g.cell === 'R2-D2')!.itemExplanations).toEqual([])
    // 문항 하나의 사실은 학습자 경향이 아니다 — 「판단할 자료 부족」 은 그대로다
    expect(withExp.guidance.find((g) => g.cell === 'R3-D2')!.lacking).toBe(without.guidance.find((g) => g.cell === 'R3-D2')!.lacking)
    expect(composeGoalReach(base({ records: [sheet], explanations: null })).explain).toEqual({ status: 'error', total: 0 })
  })
  it('v5 의 기록 로더는 판단 · 후속 확인 표를 직접 읽지 않는다 — 설명 전용 읽기만, 트랙 A 의 읽기 함수를 거쳐', () => {
    const dir = path.resolve(__dirname, '..')
    expect(fs.readFileSync(path.join(dir, 'load.ts'), 'utf8')).not.toMatch(/learning_task_attempts|learning_first_attempts/)
    const reader = fs.readFileSync(path.join(dir, 'explain-load.ts'), 'utf8')
    expect(reader).toMatch(/\.in\('task_key', \[ITEM_ANSWER_TASK_KEY, CAUSE_PROBE_TASK_KEY, CAUSE_RETRY_TASK_KEY\]\)/)
    expect(fs.readFileSync(path.join(dir, 'explain.ts'), 'utf8')).toMatch(/foldFollowups\(cause, answered\)/)
  })
})

describe('학년별 독해 지도(§0-2)', () => {
  const g2 = rec('g2a', '2026-09-10', 'g2', [items('R3-D2', 1, 3, 'g2a'), items('R4-D3', 0, 2, 'g2a'), listening(12, 5, 'g2a')])
  const g1 = rec('g1a', '2025-09-10', 'g1', [items('R3-D2', 4, 0, 'g1a')])
  it('기준 키 — 고1 · 고2 학력평가는 그 학년, 나머지는 수능 기준', () => {
    expect(['2026', 'M2609', 'H2610G3', 'H2609G2', 'H2603G1'].map(trackOfExam)).toEqual(['kice3', 'kice3', 'kice3', 'g2', 'g1'])
  })
  it('고3 · 수능 기준에서 고1 · 고2 응답지만 있으면 지도는 비어 있고, 그 응답지는 다른 기준의 지도로 따로 보인다(S12 — 닫힌 학년 안내는 없앴다)', () => {
    for (const goal of [null, base().goal]) {
      const v = composeGoalReach(base({ goal, records: [g2] }))
      expect(v.stage).toBe(goal ? 'need_record' : 'need_goal')
      expect([v.gap, v.alloc, v.outlook]).toEqual([null, null, null])
      expect([v.lines, v.guidance, v.recommend, v.checkpoints]).toEqual([[], [], [], []])
      expect(Object.keys(v.map.cells)).toEqual([]) // 수능 기준 지도는 비어 있다
      expect(v.tracks.map((t) => t.track)).toEqual(['g2'])
      expect(v.tracks[0].map.cells['R3-D2']).toMatchObject({ n: 4, correct: 1, state: 'empty' })
      expect(v.tracks[0].map.cells['R4-D3']).toMatchObject({ n: 2, state: 'insufficient' })
      expect(v.tracks[0].past).toBe(false)
    }
  })
  it('기존 고3 · 수능 기준 지도는 고1 · 고2 기록이 있어도 그대로다', () => {
    const sheet = kice('e1', '2026-10-13', [['R3-D2', 1, 3]])
    const only = composeGoalReach(base({ records: [sheet] }))
    const mixed = composeGoalReach(base({ records: [sheet, g2, g1], noLevel: { g2: 3 } }))
    for (const k of ['stage', 'map', 'gap', 'guidance', 'lines', 'alloc', 'outlook', 'recommend', 'changes', 'reached', 'hakListening'] as const) expect(mixed[k], k).toEqual(only[k])
    expect(cellMap([sheet, g2, g1], NOW)).toEqual(cellMap([sheet], NOW))
    // 학년별 지도는 따로 — 학년끼리도 섞지 않는다. 더 높은 기준의 응답지가 뒤에 있으면 「지난 학년 기록」
    expect(mixed.tracks.map((t) => [t.track, t.past, t.sheets, t.noLevel])).toEqual([['g2', false, 1, 3], ['g1', false, 1, 0]])
    expect(mixed.tracks[0].map.cells['R3-D2']).toMatchObject({ n: 4, correct: 1 })
    expect(mixed.tracks[1].map.cells['R3-D2']).toMatchObject({ n: 4, correct: 4 })
    // 「지난 기준 기록」 은 전에 골랐던 기준만(S12 — 학년 순서로 짐작하지 않는다)
    expect(composeGoalReach(base({ records: [g2, g1], pastBases: ['g1'] })).tracks.map((t) => [t.track, t.past])).toEqual([['g2', false], ['g1', true]])
  })
})

describe('학력평가 듣기 한 덩어리 칸(§0-3)', () => {
  it('과제 구분 없이 한 덩어리로 세고, 평가원 듣기 세 과제 칸에는 들어가지 않는다', () => {
    const hak3 = rec('h3', '2026-10-13', 'kice3', [items('R3-D2', 3, 1, 'h3'), listening(13, 4, 'h3')])
    const suneung = rec('su', '2026-10-20', 'kice3', [items('L2-D1', 6, 2, 'su'), items('L3-D1', 4, 1, 'su')])
    const map = cellMap([hak3, suneung], NOW)
    expect(Object.keys(map.cells).filter((c) => c.startsWith('L')).sort()).toEqual(['L2-D1', 'L3-D1'])
    expect(map.cells['L2-D1']).toMatchObject({ n: 8, correct: 6 })
    expect(cellMap([suneung], NOW).cells['L2-D1']).toEqual(map.cells['L2-D1']) // 학평 듣기가 있어도 그대로
    expect(lumpStatus([hak3, suneung], NOW, 'hak_listening')).toMatchObject({ n: 17, correct: 13, state: 'stable', records: 1 })
    const v = composeGoalReach(base({ records: [hak3, suneung] }))
    expect(v.hakListening).toMatchObject({ n: 17, correct: 13 })
    expect(v.gap!.order.every((g) => parseCell(g.cell) !== null)).toBe(true) // 한 덩어리 칸은 채울 칸 · 계획에 들어가지 않는다
    expect(composeGoalReach(base({ records: [suneung] })).hakListening).toBeNull()
  })
  it('찍은 문항은 정답으로 세지 않는다(칸과 같은 규칙) · 고1 · 고2 는 그 학년 지도 쪽에', () => {
    const marked = rec('h3', '2026-10-13', 'kice3', [listening(3, 0, 'a').map((it) => ({ ...it, mark: 'guess' as const })), listening(2, 1, 'b')])
    expect(lumpStatus([marked], NOW, 'hak_listening')).toMatchObject({ n: 6, correct: 2, guessed: 3, guessedCorrect: 3, state: 'empty' })
    const g2 = rec('g2a', '2026-09-10', 'g2', [items('R3-D2', 1, 3, 'g2a'), listening(12, 5, 'g2a')])
    const v = composeGoalReach(base({ records: [g2] }))
    expect(v.hakListening).toBeNull()
    expect(v.tracks[0].listening).toMatchObject({ n: 17, correct: 12 })
  })
})

describe('「짧은 확인」 뼈대(§0-보2)', () => {
  it('안내가 자료 부족인 독해 칸에서만 제안한다 — 듣기 칸에는 쓸 도구가 없다', () => {
    expect(CHECK_TOOLS.map((t) => t.id)).toEqual(['vocab_check', 'sentence_check', 'speed_check', 'designed_items'])
    expect(offersShortCheck({ cell: 'R3-D2', lacking: true })).toBe(true)
    expect(offersShortCheck({ cell: 'R3-D2', lacking: false })).toBe(false)
    expect(offersShortCheck({ cell: 'L2-D2', lacking: true })).toBe(false)
    expect(toolsForCell('L2-D2')).toEqual([])
  })
  it('결과는 기준 대비 사실과 오차 폭으로 말한다 — 문항 수가 적을수록 폭이 넓다', () => {
    const r = (tool: ShortCheckResult['tool'], observed: ShortCheckResult['observed']): ShortCheckResult => ({ tool, materialRev: 'draft', cell: 'R3-D2', takenAt: '2026-11-01T03:00:00.000Z', enteredAt: '2026-11-01T03:10:00.000Z', observed })
    expect(resultSays(r('vocab_check', { kind: 'count', n: 40, k: 34 }))).toEqual({ fact: '낱말 40개 가운데 34개의 뜻을 골랐어요', range: '낱말 40개로 본 것이라 약 71~93% 사이로 봐요' })
    expect(resultSays(r('sentence_check', { kind: 'count', n: 8, k: 5 })).fact).toBe('문장 8개 가운데 5개의 뜻을 골랐어요')
    expect(resultSays(r('designed_items', { kind: 'count', n: 10, k: 4 })).fact).toBe('10문항 가운데 4문항에서 고른 답이 같은 방식으로 어긋났어요')
    expect(resultSays(r('speed_check', { kind: 'speed', wpm: [118, 132], comprehension: { n: 4, k: 3 } }))).toEqual({ fact: '글 2개를 분당 약 125낱말로 읽었어요(내용 확인 4문항 중 3)', range: '글마다 분당 118~132낱말이었어요' })
    const wide = ratioRange(5, 8)!, narrow = ratioRange(50, 80)!
    expect(wide[1] - wide[0]).toBeGreaterThan(narrow[1] - narrow[0])
    expect(ratioRange(1, 0)).toBeNull()
  })
  it('방법을 한 주기(2주) 한 뒤 같은 확인을 다시 권한다', () => {
    expect(recheckOn('2026-11-01T03:00:00.000Z')).toBe('2026-11-15')
    expect([recheckDue('2026-11-01T03:00:00.000Z', '2026-11-14T03:00:00.000Z'), recheckDue('2026-11-01T03:00:00.000Z', '2026-11-15T00:10:00.000Z')]).toEqual([false, true])
  })
  it('짧은 확인의 결과는 칸 상태의 재료가 아니다 · 화면에 점수 · 등급 · 사람을 평가하는 말이 없다', () => {
    const dir = path.resolve(__dirname, '..')
    for (const f of ['cells.ts', 'compose.ts', 'load.ts', 'gap.ts']) expect(fs.readFileSync(path.join(dir, f), 'utf8'), f).not.toMatch(/short-check|ShortCheckResult/)
    const text = [fs.readFileSync(path.join(dir, 'short-check.ts'), 'utf8'), fs.readFileSync(path.join(dir, 'explain.ts'), 'utf8')].join('\n').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*\*)/.test(l)).join('\n')
    expect(text.match(/등급|점수|수준이 낮|실력|약점|취약|부족한 학습자|못하는/)?.[0] ?? null).toBeNull()
    const screen = fs.readFileSync(path.resolve(dir, '../../../../components/csat/goal/GoalReachScreen.tsx'), 'utf8')
    const block = screen.slice(screen.indexOf('function ShortCheck('))
    expect(block.match(/실력|약점|취약|수준이 낮|못하는|[0-9]+점/)?.[0] ?? null).toBeNull()
    expect(block).toMatch(/건너뛰기/)
    expect(block).toMatch(/시험이 아니고, 결과는 지도에 넣지 않아요/)
  })
})

describe('「고치기」 는 앞 주기의 점검 물음을 닫는다', () => {
  it('계획을 고칠 때 기다리던 점검을 기록으로 닫는다(고른 것 없음 · 판정은 남긴다)', () => {
    const server = fs.readFileSync(path.resolve(__dirname, '../server.ts'), 'utf8')
    expect(server).toMatch(/closedBy: 'rebuild'/)
    expect(server).toMatch(/chosen: null, closedBy: 'rebuild' \}, resolved_at: now\.toISOString\(\)/)
  })
})
