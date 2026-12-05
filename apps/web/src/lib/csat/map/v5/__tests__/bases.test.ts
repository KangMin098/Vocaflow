// apps/web/src/lib/csat/map/v5/__tests__/bases.test.ts
// 기준별 지도(설계서 §0-보3 · S12)의 완료 기준을 고정한다. 시각은 전부 주입.
//   · 고3 · 수능 기준의 지도 · 채울 칸 · 계획 · 전망은 S12 앞과 같다(고정본 kice3-golden.json — S12 앞 엔진의 결과로 만들었다)
//   · 기준은 학습자가 고른다 — 응답지로 제안만 · 기준을 바꾸면 앞 기준은 「지난 기준 기록」
//   · 두 기준의 응답지를 섞어 넣어도 각 기준의 지도에만 들어간다(환산 없음)
//   · 고1 · 고2 기준에서 목표 → 채울 칸 → 계획 → 전망이 열린다 · 회차 추천과 시험 기준점은 그 기준의 학력평가
//   · 불안정 칸 표시 · 학력평가 듣기는 한 덩어리 칸(L0)

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { basisGoalOf, basisInfo, basisOfPlanGoal, type BasisRow } from '../basis'
import { recordsForBasis } from '../cells'
import { examAnchors, hakAnchorMonths } from '../check'
import { composeGoalReach } from '../compose'
import { BASES, BASIS_LABEL, BASIS_TABLE, exactCells, marginCells, scoreTarget, taskOf, tasksOf, TASKS, unstableCells, type Basis, type Grade } from '../definition'
import golden from './kice3-golden.json'
import { base, EXAMS, items, kiceCore, kiceScenes, listening, NOW, rec, sheetOf } from './bases.fixtures'

const GRADES: Grade[] = [1, 2, 3, 4, 5, 6]

describe('고3 · 수능 기준은 그대로다(완료 기준 ③)', () => {
  it('지도 · 채울 칸 · 계획 · 진행 · 전망 · 추천 · 시험 기준점이 S12 앞의 결과와 같다 — 기준을 안 주든 kice3 로 주든', () => {
    const scenes = kiceScenes()
    expect(Object.keys(scenes).sort()).toEqual(Object.keys(golden).sort())
    for (const [name, input] of Object.entries(scenes)) {
      expect(kiceCore(composeGoalReach(input)), name).toEqual((golden as Record<string, unknown>)[name])
      expect(kiceCore(composeGoalReach({ ...input, basis: 'kice3', pastBases: ['g1', 'g2'] })), name).toEqual((golden as Record<string, unknown>)[name])
    }
  })
  it('고3 · 수능 기준의 필요 수준표 · 과제는 정본 표 그대로다', () => {
    const req = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../requirements.data.json'), 'utf8')) as { grades: Record<string, { target: number; exact: { cells: string[] }; margin: { cells: string[] } }> }
    for (const g of GRADES) {
      expect(exactCells(g), `exact ${g}`).toEqual(req.grades[g].exact.cells)
      expect(marginCells(g, 'kice3'), `margin ${g}`).toEqual(req.grades[g].margin.cells)
      expect(scoreTarget(g, 'kice3')).toEqual(req.grades[g].target)
    }
    expect(tasksOf('kice3')).toBe(TASKS)
    expect(TASKS.map((t) => t.id)).not.toContain('L0')
    const recs = kiceScenes().mixedTracks.records
    expect(recordsForBasis(recs, 'kice3')).toBe(recs)
  })
})

describe('기준은 학습자가 고른다(완료 기준 ②)', () => {
  const row = (id: number, basis: Basis, kind: 'choose' | 'goal' = 'choose', g: Grade | null = null): BasisRow => ({ id, basis, kind, targetGrade: g, targetDate: g ? '2027-03-01' : null, weeklyMinutes: g ? 300 : null, createdAt: NOW })
  it('고른 적도 응답지도 없으면 기준이 없다 — 처음에 고르게 한다(학년으로 정하지 않는다)', () => {
    expect(basisInfo([], [])).toEqual({ current: null, chosen: false, suggested: null, past: [] })
  })
  it('응답지가 있으면 가장 최근 시험의 종류를 제안하고, 고른 것이 없을 때만 그것을 쓴다', () => {
    const sheets = [{ track: 'g1' as const, takenAt: '2026-03-10T03:00:00.000Z' }, { track: 'g2' as const, takenAt: '2026-09-10T03:00:00.000Z' }]
    expect(basisInfo([], sheets)).toEqual({ current: 'g2', chosen: false, suggested: 'g2', past: [] })
    // 고른 것이 제안보다 앞선다 — 응답지 종류가 달라도 기준을 바꾸지 않는다(제안만)
    expect(basisInfo([row(1, 'g1')], sheets)).toEqual({ current: 'g1', chosen: true, suggested: 'g2', past: [] })
  })
  it('기준을 바꾸면 앞 기준은 지난 기준이다 · 되돌아가면 지금 기준이다', () => {
    expect(basisInfo([row(1, 'g1'), row(2, 'g2')], []).past).toEqual(['g1'])
    expect(basisInfo([row(1, 'g1'), row(2, 'g2'), row(3, 'kice3')], [])).toMatchObject({ current: 'kice3', past: ['g1', 'g2'] })
    expect(basisInfo([row(1, 'g1'), row(2, 'g2'), row(3, 'g1')], [])).toMatchObject({ current: 'g1', past: ['g2'] })
  })
  it('목표는 기준마다 따로다 — 그 기준의 가장 늦은 목표 · 고3 · 수능 기준의 목표는 여기 두지 않는다', () => {
    const rows = [row(1, 'g1'), row(2, 'g1', 'goal', 3), row(3, 'g2', 'goal', 2), row(4, 'g1', 'goal', 2)]
    expect(basisGoalOf(rows, 'g1')).toMatchObject({ id: 4, targetGrade: 2 })
    expect(basisGoalOf(rows, 'g2')).toMatchObject({ id: 3, targetGrade: 2 })
    expect(basisGoalOf(rows, 'kice3')).toBeNull()
  })
  it('계획 한 판의 기준 — 적혀 있지 않은 앞선 판은 고3 · 수능 기준이다', () => {
    expect([{ basis: 'g1' }, { basis: 'g2' }, { basis: 'kice3' }, {}, null, { basis: 'x' }].map(basisOfPlanGoal)).toEqual(['g1', 'g2', 'kice3', 'kice3', 'kice3', 'kice3'])
  })
  it('기준을 바꾼 학습자 — 앞 기준의 지도는 「지난 기준 기록」 으로 따로, 지금 기준의 지도와 섞이지 않는다', () => {
    const g1 = sheetOf('g1', 3, 'a1', '2026-09-10', [['R3-D2', 1, 3]])
    const g2 = sheetOf('g2', 3, 'b1', '2026-10-13', [['R2-D2', 0, 4]])
    const after = composeGoalReach(base({ basis: 'g2', pastBases: ['g1'], records: [g1, g2] }))
    expect(after.basis).toBe('g2')
    expect(after.tracks.map((t) => [t.track, t.past, t.sheets])).toEqual([['g1', true, 1]])
    expect(after.tracks[0].map.cells['R3-D2']).toMatchObject({ n: 4, correct: 1 })
    // 지금 기준의 지도 · 채울 칸은 고2 응답지만으로 — 고1 응답지가 있든 없든 같다
    const alone = composeGoalReach(base({ basis: 'g2', records: [g2] }))
    for (const k of ['stage', 'map', 'gap', 'lines', 'alloc', 'outlook'] as const) expect(after[k], k).toEqual(alone[k])
    // 고른 적 없는 다른 기준의 응답지는 「다른 기준의 기록」(past 아님)
    expect(composeGoalReach(base({ basis: 'g2', records: [g1, g2] })).tracks.map((t) => [t.track, t.past])).toEqual([['g1', false]])
  })
})

describe('두 기준의 응답지를 섞어 넣어도 각 기준의 지도에만 들어간다', () => {
  const k = sheetOf('kice3', 3, 'k1', '2026-10-13', [['R3-D2', 1, 3]])
  const a = sheetOf('g1', 3, 'a1', '2026-10-14', [['R2-D2', 0, 4]])
  const b = sheetOf('g2', 3, 'b1', '2026-10-15', [['R1-D2', 2, 2]])
  it('어느 기준에서 보든 그 기준의 응답지만으로 계산한 것과 같다', () => {
    for (const [basis, own] of [['kice3', k], ['g1', a], ['g2', b]] as const) {
      const mixed = composeGoalReach(base({ basis, records: [k, a, b] })), alone = composeGoalReach(base({ basis, records: [own] }))
      for (const key of ['stage', 'map', 'gap', 'guidance', 'lines', 'alloc', 'outlook', 'hakListening'] as const) expect(mixed[key], `${basis} ${key}`).toEqual(alone[key])
      expect(mixed.map.window.records, basis).toBe(1)
      expect(mixed.tracks.map((t) => t.track).sort(), basis).toEqual(BASES.filter((x) => x !== basis).sort())
    }
  })
  it('다른 기준의 응답지만 있으면 지금 기준의 지도는 비어 있다 — 옮겨 넣지 않는다', () => {
    const v = composeGoalReach(base({ basis: 'g1', records: [k, b] }))
    expect(v.stage).toBe('need_record')
    expect(Object.keys(v.map.cells)).toEqual([])
    expect([v.gap, v.alloc, v.outlook]).toEqual([null, null, null])
  })
  it('「지금 몇 등급」 을 다른 기준의 점수로 말하지 않는다 — 기준 사이의 환산 값이 화면 한 벌에 없다', () => {
    const v = composeGoalReach(base({ basis: 'g1', records: [k, a] }))
    expect(v.current.grade).toBeNull()
    expect(JSON.stringify(v)).not.toMatch(/환산|수능 \d등급/)
  })
})

describe('고1 · 고2 기준의 목표 영역(완료 기준 ①)', () => {
  it('그 기준의 필요 수준표는 「2022~2026년 학력평가 기준」 — 등급마다 판이 있고, 듣기는 L0 한 덩어리', () => {
    for (const basis of ['g1', 'g2'] as const) {
      expect(BASIS_TABLE[basis]).toBe('2022~2026년 학력평가 기준')
      for (const g of GRADES) {
        expect(scoreTarget(g, basis), `${basis} ${g}`).not.toBeNull()
        // 여유 판 = 한 등급 위의 딱 맞춘 판
        if (g > 1) expect(marginCells(g, basis), `${basis} ${g}`).toEqual(exactCells((g - 1) as Grade, basis))
        expect(marginCells(g, basis).filter((c) => /^L[123]-/.test(c)), `${basis} ${g} 평가원 듣기 과제 없음`).toEqual([])
      }
      expect(tasksOf(basis).map((t) => t.id)).toEqual(['R5', 'E2', 'R1', 'R6', 'R3', 'R2', 'V2', 'S2', 'R4', 'L0'])
      expect(marginCells(3, basis).some((c) => c.startsWith('L0-'))).toBe(true)
    }
    expect(taskOf('L0')).toMatchObject({ section: 'listening', pointsPerExam: 37 })
    expect(BASIS_LABEL).toEqual({ g1: '고1 학력평가', g2: '고2 학력평가', kice3: '고3 · 수능' })
  })
  it('목표 「고1 학력평가 3등급」 → 채울 칸 → 계획 → 전망이 열린다 · 채울 칸은 그 기준의 판에서만', () => {
    const v = composeGoalReach(base({ basis: 'g1', records: [sheetOf('g1', 3, 'a1', '2026-10-13', [['R3-D2', 1, 3], ['L0-D1', 1, 3]])], exams: EXAMS, takenExamIds: ['H2503G1'] }))
    expect(v.stage).toBe('ready')
    expect(v.targetScore).toBe(scoreTarget(3, 'g1'))
    const need = new Set<string>(marginCells(3, 'g1'))
    expect(v.gap!.order.length).toBeGreaterThan(0)
    for (const g of v.gap!.order) expect(need.has(g.cell), g.cell).toBe(true)
    expect(v.gap!.order.map((g) => g.cell)).toEqual(expect.arrayContaining(['R3-D2', 'L0-D1']))
    expect(v.lines.map((l) => l.cell).sort()).toEqual(v.gap!.order.map((g) => g.cell).sort())
    expect(v.alloc).not.toBeNull()
    expect(v.outlook).not.toBeNull()
    // 회차 추천은 그 기준의 학력평가만 · 이미 넣은 회차는 빼고
    expect(v.recommend.map((r) => r.examId).sort()).toEqual(['H2506G1', 'H2609G1'])
    expect(composeGoalReach(base({ basis: 'g2', records: [sheetOf('g2', 3, 'b1', '2026-10-13', [['R3-D2', 1, 3]])], exams: EXAMS })).recommend.map((r) => r.examId).sort()).toEqual(['H2603G2', 'H2611G2'])
  })
  it('응답지가 없는 선행 학습자 — 고1 기준을 고르고 목표를 정하면 응답지를 기다린다(need_record)', () => {
    expect(composeGoalReach(base({ basis: 'g1', goal: null })).stage).toBe('need_goal')
    const v = composeGoalReach(base({ basis: 'g1', exams: EXAMS }))
    expect(v.stage).toBe('need_record')
    expect(v.tracks).toEqual([])
  })
  it('학력평가 듣기 — 통계로 단계를 아는 문항만 L0 칸에 들어가고, 모르는 문항은 세지 않는다', () => {
    const r = rec('a1', '2026-10-13', 'g1', [listening(3, 1, 'a', 1), listening(2, 2, 'b', 2), listening(4, 0, 'c', null), items('R3-D2', 4, 0, 'a1')])
    const v = composeGoalReach(base({ basis: 'g1', records: [r] }))
    expect(v.map.cells['L0-D1']).toMatchObject({ n: 4, correct: 3 })
    expect(v.map.cells['L0-D2']).toMatchObject({ n: 4, correct: 2 })
    expect(Object.keys(v.map.cells).filter((c) => c.startsWith('L0-')).sort()).toEqual(['L0-D1', 'L0-D2'])
    expect(v.hakListening).toBeNull()
    // 같은 응답지가 고3 · 수능 기준에서는 어느 칸에도 들어가지 않는다
    expect(Object.keys(composeGoalReach(base({ records: [r] })).map.cells)).toEqual([])
  })
  it('시험 기준점은 그 학년 학력평가가 실제로 있었던 달에서만 읽는다(지어내지 않는다)', () => {
    expect(hakAnchorMonths('g1', EXAMS.map((e) => e.id))).toEqual([3, 6, 9])
    expect(hakAnchorMonths('g2', EXAMS.map((e) => e.id))).toEqual([3, 11])
    expect(hakAnchorMonths('g1', ['2026', 'M2609'])).toEqual([])
    expect(examAnchors(NOW, '2027-07-01', 'g1', EXAMS)).toEqual([{ month: '2027-03', label: '고1 학력평가' }, { month: '2027-06', label: '고1 학력평가' }])
    expect(examAnchors(NOW, '2027-07-01', 'g1', [])).toEqual([])
  })
})

describe('불안정 칸 표시(완료 기준 ④)', () => {
  it('규칙 — 한 등급 위의 판에서 분할마다 들어왔다 나갔다 한 칸. 표 안의 칸만 표시하고, 표 밖의 칸은 따로 말한다', () => {
    const data = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../requirements.hak.data.json'), 'utf8')) as { tracks: Record<string, { unstableExact: Record<string, string[]> }>; kice3: { unstableExact: Record<string, string[]> } }
    let marked = 0
    for (const basis of BASES) for (const g of GRADES) {
      const u = unstableCells(g, basis), table = new Set<string>(marginCells(g, basis))
      const src = (basis === 'kice3' ? data.kice3 : data.tracks[basis]).unstableExact[String(Math.max(1, g - 1))] ?? []
      expect([...u.inTable, ...u.outOfTable].sort(), `${basis} ${g}`).toEqual([...src].sort())
      for (const c of u.inTable) expect(table.has(c)).toBe(true)
      for (const c of u.outOfTable) expect(table.has(c)).toBe(false)
      marked += u.inTable.length
    }
    expect(marked).toBeGreaterThan(0)
    expect(unstableCells(6, 'kice3').inTable.sort()).toEqual(['L3-D1', 'R2-D1'])
  })
  it('채울 칸에 표시만 붙는다 — 순서 · 채울 칸 여부는 바꾸지 않는다', () => {
    const v = composeGoalReach(base({ records: [sheetOf('kice3', 6, 'e6', '2026-10-13', [['R2-D1', 1, 3], ['E2-D1', 1, 3]])], goal: { targetGrade: 6, targetDate: '2026-12-27', weeklyMinutes: 200, versionId: 3 } }))
    expect(Object.fromEntries(v.gap!.order.map((g) => [g.cell, g.unstable]))).toEqual({ 'R2-D1': true, 'E2-D1': false })
    expect(v.gap!.order.map((g) => g.cell).sort()).toEqual(['E2-D1', 'R2-D1'])
  })
})

describe('화면의 한계 표기 · 금지 표현(완료 기준 ④ ⑤)', () => {
  const screen = fs.readFileSync(path.resolve(__dirname, '../../../../../components/csat/goal/GoalReachScreen.tsx'), 'utf8')
  it('학력평가 기준의 한계 다섯 가지를 화면에 적는다', () => {
    for (const text of ['2022~2026년 학력평가의 등급 비율로 만든 기준이에요', '실제 학습자로 확인된 기준이 아니에요(고3 · 수능 기준도 같아요)', '이 칸은 기준이 아직 불안정해요', '듣기는 유형을 나누지 않고 한 덩어리로 봐요', '다른 기준의 등급으로 바꿔 말하지 않아요']) expect(screen, text).toContain(text)
    expect(screen).toContain('data-testid="unstable-cell"')
    expect(screen).toContain('중학생이거나 처음이라면 고1 기준부터')
    // 짧은 확인의 기준별 값이 생겼다(S14) — 「평가원 지문 기준으로 말해요」 안내는 없다
    expect(screen).not.toContain('평가원(수능 · 모의평가) 독해 지문이에요')
    expect(screen).toContain('data-testid="check-basis"')
  })
  it('학년을 묻지 않는다 · 닫힌 학년 안내는 없다', () => {
    expect(screen).not.toMatch(/몇 학년|학년을 (골라|선택|입력)|아직 목표 기준표가 없어요|grade_only/)
  })
  it('사람을 평가하거나 확정하는 표현이 없다', () => {
    const added = [screen, fs.readFileSync(path.resolve(__dirname, '../basis.ts'), 'utf8')].join('\n').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
    expect(added).not.toMatch(/진단 결과|판정|수준 미달|실력이 (낮|부족)|당신의 등급|확정했|못해요|약점/)
  })
  it('새 화면 부품(v2 · scene · flow)에도 사람을 평가하는 말 · 지시문 낱말이 없다', () => {
    // 「판정」은 v2 가 「실력 판정이 아니에요」 같은 부정 고지로 쓰므로 여기서는 보지 않는다
    const root = path.resolve(__dirname, '../../../../../components/csat/goal')
    const hits: string[] = []
    for (const dir of ['v2', 'scene', 'flow']) {
      for (const f of fs.readdirSync(path.join(root, dir))) {
        if (!/\.tsx?$/.test(f)) continue
        const src = fs.readFileSync(path.join(root, dir, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
        const m = src.match(/진단 결과|수준 미달|실력이 (낮|부족)|당신의 등급|확정했|약점|엔진이|필수 자리|여유 판/g)
        if (m) hits.push(`${dir}/${f}: ${m.join(', ')}`)
      }
    }
    expect(hits).toEqual([])
  })
})
