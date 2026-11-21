// apps/web/src/lib/csat/map/v5/__tests__/sheet-input.test.ts
// 응답지 「한꺼번에 넣기」(S13 §1-3) — 숫자열을 답으로 읽는 규칙과, 화면이 응답지 입력에서 지키는 키보드 약속을 고정한다.

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { bulkFillSays, bulkMismatch, draftWorthKeeping, earliestTakenDate, parseAnswerString, readSheetDraft, SHIFT_ASK, tooEarlySays, tooLateSays } from '../sheet-input'

describe('숫자열을 답으로', () => {
  it('붙여 쓴 것 · 띄어 쓴 것 · 쉼표 · 줄바꿈을 같은 답으로 읽는다', () => {
    const want = [3, 1, 4, 5, 2]
    for (const text of ['31452', '3 1 4 5 2', '3,1,4,5,2', '31\n45\r\n2', ' 3\t1 4,5 2 ']) expect(parseAnswerString(text, 5).answers, JSON.stringify(text)).toEqual(want)
  })
  it('0 - . _ x 는 답 없음으로 자리를 채운다 — 자리를 밀지 않는다', () => {
    expect(parseAnswerString('1 0 3 - 5 . 2 _ x X', 10).answers).toEqual([1, null, 3, null, 5, null, 2, null, null, null])
  })
  it('6~9 나 글자는 답으로 읽지 않고 버린 글자로 알려 준다(조용히 삼키지 않는다)', () => {
    const p = parseAnswerString('12a67번3', 45)
    expect(p.answers).toEqual([1, 2, 3])
    expect(p.skipped).toEqual(['a', '6', '7', '번'])
    expect(p.read).toBe(3)
  })
  it('필요한 수보다 많으면 앞에서부터만 쓰고, 읽은 수는 그대로 센다', () => {
    const p = parseAnswerString('1234512345', 4)
    expect(p.answers).toEqual([1, 2, 3, 4])
    expect(p.read).toBe(10)
  })
  it('45자리 전체 · 독해만(28자리)', () => {
    const key = '514323434251511231154125423324225434434125533'
    expect(parseAnswerString(key, 45).answers).toEqual([...key].map(Number))
    expect(parseAnswerString(key.slice(17), 28).answers).toHaveLength(28)
  })
})

describe('채운 결과를 그대로 말한다', () => {
  const says = (text: string, want: number, from: number) => bulkFillSays(parseAnswerString(text, want), want, from)
  it('딱 맞으면 채운 수만', () => {
    expect(says('1'.repeat(45), 45, 1)).toBe('1번부터 45문항을 채웠어요.')
    expect(says('2'.repeat(28), 28, 18)).toBe('18번부터 28문항을 채웠어요.')
  })
  it('모자라면 어디부터 그대로인지 · 넘치면 쓰지 않은 수 · 읽지 못한 글자가 있으면 자리를 확인하라고', () => {
    expect(says('12345', 45, 1)).toBe('1번부터 5문항을 채웠어요. 숫자가 5개라 6번부터는 그대로예요. 한 칸씩 밀렸을 수 있어요 — 몇 번부터인지 확인해 주세요.')
    expect(says('1'.repeat(47), 45, 1)).toContain('뒤의 2개는 쓰지 않았어요')
    expect(says('12a3', 45, 1)).toContain('답으로 읽지 못한 글자 1개(a)는 건너뛰었어요')
  })
  it('읽을 것이 없으면 무엇을 쓰면 되는지', () => {
    expect(says('', 45, 1)).toBe('숫자를 넣어 주세요.')
    expect(says('가나다', 45, 1)).toBe('답으로 읽을 수 있는 숫자가 없어요. 1~5 와 0(답 없음)만 써 주세요.')
  })
})

describe('응답지 입력 화면의 키보드 약속(소스에서)', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../../../../components/csat/goal/GoalReachScreen.tsx'), 'utf8')
  it('한 문항의 답 단추 다섯은 탭 정지점 하나다(고른 답 · 없으면 1번) — 45문항에 탭 225번이 되지 않게', () => {
    expect(src).toContain('tabIndex={choices[no] === c || ((choices[no] ?? null) === null && c === 1) ? 0 : -1}')
    expect(src).toContain('role="radiogroup"')
    expect(src).toContain('onKeyDown={onRowKey(no)}')
  })
  it('숫자 · 화살표 · 지우기 · 표시 키를 받고, 화면에 그 방법을 적어 둔다', () => {
    for (const k of ["k >= '1' && k <= '5'", "'ArrowDown'", "'ArrowUp'", "'Backspace'", "k === 'g'", "k === 't'"]) expect(src, k).toContain(k)
    expect(src).toContain('data-testid="sheet-keys"')
    expect(src).toContain('data-testid="sheet-bulk"')
    // 조합 키(Ctrl · Alt · Meta)는 건드리지 않는다 — 브라우저 · 보조 기술의 단축키를 가로채지 않는다
    expect(src).toContain('if (e.ctrlKey || e.metaKey || e.altKey) return')
  })
  it('보류 관문이 가린 응답지는 「없음」 으로 삼키지 않고 말한다', () => {
    expect(src).toContain('data-testid="held-note"')
    expect(fs.readFileSync(path.resolve(__dirname, '../load.ts'), 'utf8')).toContain('held: { sheets: allSessRows.length - sessRows.length, failed: gateFailed }')
  })
})

describe('자리가 밀린 응답지 · 시험 날짜 · 넣던 답 되살리기(S22)', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../../../../components/csat/goal/GoalReachScreen.tsx'), 'utf8')
  it('자릿수가 문항 수와 다르면 모자랄 때도 넘칠 때도 같은 말로 묻는다', () => {
    const says = (text: string) => bulkFillSays(parseAnswerString(text, 45), 45, 1)
    expect(says('1'.repeat(44))).toBe(`1번부터 44문항을 채웠어요. 숫자가 44개라 45번부터는 그대로예요. ${SHIFT_ASK}`)
    expect(says('1'.repeat(46))).toBe(`1번부터 45문항을 채웠어요. 숫자가 46개예요 — 뒤의 1개는 쓰지 않았어요. ${SHIFT_ASK}`)
    expect(says('1'.repeat(45))).not.toContain('밀렸을')
    expect([bulkMismatch(44, 45), bulkMismatch(46, 45), bulkMismatch(45, 45), bulkMismatch(null, 45), bulkMismatch(27, 28), bulkMismatch(28, 28)]).toEqual([true, true, false, false, true, false])
  })
  it('화면: 저장 전에 자리 밀림을 묻고(빈칸 확인보다 먼저), 모자란 채 넣은 기록에는 표시가 남는다', () => {
    expect(src).toContain("if (bulkMismatch(bulkRead, 46 - from) && !skip.shift) { setAsk({ kind: 'shift', read: bulkRead!, want: 46 - from }); return }")
    expect(src.indexOf("setAsk({ kind: 'shift'")).toBeLessThan(src.indexOf("setAsk({ kind: 'blank'"))
    expect(src).toContain('data-testid="sheet-shift"')
    expect(src).toContain('data-testid="record-unanswered">답이 모자란 채 넣음({s.unanswered}문항)')
    const load = fs.readFileSync(path.resolve(__dirname, '../load.ts'), 'utf8')
    expect(load).toContain("unanswered: Math.max(0, (scope === 'reading' ? 28 : 45) - mine.filter((r) => (scope === 'reading' ? (r.item_no as number) >= 18 : true) && (r.chosen_option !== null || r.confidence === 'timeout')).length)")
  })
  it('그 시험이 있기 전 날짜는 받지 않는다 — 아는 것은 해와 달까지라 그 달 1일이 아래 끝', () => {
    expect(['2025', '2014A', 'M2706', 'M2609', 'H2603G1', 'H2510G3'].map(earliestTakenDate)).toEqual(['2024-11-01', '2013-11-01', '2026-06-01', '2025-09-01', '2026-03-01', '2025-10-01'])
    expect(['엉뚱', 'M2713', ''].map(earliestTakenDate)).toEqual([null, null, null])
    expect(tooEarlySays('M2706', '2025-10-01', '2027학년도 6월 모의평가')).toBe('2027학년도 6월 모의평가 — 2026년 6월에 치른 시험이에요. 그보다 앞선 날짜에는 볼 수 없었어요. 「실제로 본 날짜」 를 확인해 주세요.')
    expect([tooEarlySays('M2706', '2026-06-01'), tooEarlySays('M2706', '2026-10-01'), tooEarlySays('엉뚱', '2000-01-01'), tooEarlySays('2025', '')]).toEqual([null, null, null, null])
    // 저장 전 확인(서버)과 화면이 같은 함수를 쓴다
    expect(fs.readFileSync(path.resolve(__dirname, '../server.ts'), 'utf8')).toContain('const early = tooEarlySays(b.examId, b.takenAt, examLabelOf(b.examId))')
    // 날짜 칸에 min 을 달지 않는다 — 달면 브라우저 말풍선만 뜨고 까닭(어느 달에 치른 시험인지)을 말하는 우리 문장이 나오지 않는다(자동 실행에서 확인)
    expect(src).not.toContain('min={earliestTakenDate')
    expect(src).toContain("const early = tooEarlySays(examId, takenAt, exams.find((x) => x.id === examId)?.label)")
  })
  it('오늘보다 뒤 날짜는 저장 전에 까닭을 말한다(작업 F · E2E-B-3) — 오늘은 서울 날짜 · 시각은 부르는 쪽이 준다', () => {
    const now = '2026-11-17T16:30:00.000Z' // 서울 11월 18일 01:30
    expect(tooLateSays('2026-11-19', now)).toBe('본 날짜(2026년 11월 19일)가 오늘보다 뒤예요. 시험을 실제로 본 날을 넣어 주세요.')
    expect([tooLateSays('2026-11-18', now), tooLateSays('2026-11-01', now), tooLateSays('', now), tooLateSays('2026-11-19', '엉뚱')]).toEqual([null, null, null, null])
    // 저장 전 확인(서버)이 실제 오늘로 본다 — 점수만 넣기와 같다
    expect(fs.readFileSync(path.resolve(__dirname, '../server.ts'), 'utf8')).toContain('const late = now ? tooLateSays(b.takenAt, now.toISOString()) : null')
    expect(fs.readFileSync(path.resolve(__dirname, '../../../../../app/api/csat/goal-reach/route.ts'), 'utf8')).toContain('precheckSheet(ctx.db, ctx.userId, body, new Date())')
  })
  it('넣던 응답지 — 이 탭에만 잠깐 두고, 꼴이 맞지 않거나 다른 기준의 것은 버린다', () => {
    const d = { basis: 'kice3', examId: '2025', scope: 'full', takenAt: '2026-11-01', takenTime: '', choices: { 1: 3, 2: null, 3: 9, 99: 1 }, marks: { 1: 'guess' }, seen: {}, marksAsked: true, finished: 'yes', through: '', reportScore: '', reportGrade: '', bulkRead: 44 }
    const back = readSheetDraft(JSON.stringify(d), 'kice3')!
    expect(back.choices).toEqual({ 1: 3, 2: null }) // 1~5 가 아닌 답 · 없는 문항 번호는 버린다
    expect([back.examId, back.takenAt, back.marksAsked, back.finished, back.bulkRead]).toEqual(['2025', '2026-11-01', true, 'yes', 44])
    expect(readSheetDraft(JSON.stringify(d), 'g1')).toBeNull()
    expect([readSheetDraft(null, 'kice3'), readSheetDraft('{깨진', 'kice3'), readSheetDraft(JSON.stringify({ ...d, examId: '', choices: {} }), 'kice3')]).toEqual([null, null, null])
    expect([draftWorthKeeping({ examId: '', choices: {} }), draftWorthKeeping({ examId: '', choices: { 5: 2 } }), draftWorthKeeping({ examId: '2025', choices: {} })]).toEqual([false, true, true])
    // 서버에는 저장 전까지 보내지 않는다(브라우저 저장소만) · 저장되면 지운다
    expect(src).toContain('window.sessionStorage.setItem(SHEET_DRAFT_KEY, JSON.stringify(d))')
    expect(src).toMatch(/dropDraft\(\)\s*\n\s*reload\('rec-h'\)/) // B-W19 — 저장 뒤 시험 기록 제목으로
    expect(src).toContain('data-testid="sheet-restored"')
  })
  it('「절반 이상 맞히는 중」 — 규칙(흔들림 ≥ 0.50)과 같은 말', () => {
    expect(src).toContain("' · 절반 이상 맞히는 중'")
    expect(src).not.toContain('절반 넘게')
    expect(fs.readFileSync(path.resolve(__dirname, '../gap.ts'), 'utf8')).toContain('overHalf: status.n > 0 && (status.rate ?? 0) >= SHAKY_RATE')
  })
})
