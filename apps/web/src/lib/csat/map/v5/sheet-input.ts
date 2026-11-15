// apps/web/src/lib/csat/map/v5/sheet-input.ts
//
// 응답지 입력을 줄이는 순수 함수(S13 §1-3) — 답 45개를 하나씩 누르지 않고 숫자열로 넣는다.
// 여기서는 글자를 답으로 바꾸기만 한다. 채점 · 저장은 기존 경로 그대로다(화면이 고른 답을 그대로 보낸다).

/** 숫자열에서 「답 없음」 으로 읽는 글자 */
const BLANK = new Set(['0', '-', '.', '_', 'x', 'X'])

export interface ParsedAnswers {
  /** 앞에서부터 채울 답 — 1~5 또는 null(답 없음). 길이는 want 를 넘지 않는다 */
  answers: (number | null)[]
  /** 답으로 읽은 글자 수(넘친 것 포함) */
  read: number
  /** 답으로 읽을 수 없어 건너뛴 글자(공백 · 쉼표 · 줄바꿈 · 탭은 세지 않는다) — 6~9 나 글자가 섞였을 때 알려 주려고 */
  skipped: string[]
}

/**
 * 「한꺼번에 넣기」 — `3 1 4 5 2 …` · `31452…` · `3,1,4,5,2` 를 답으로 읽는다.
 * 1~5 = 고른 답 · 0 - . _ x = 답 없음(자리만 차지) · 공백 · 쉼표 · 줄바꿈은 구분자.
 * 그 밖의 글자(6~9 · 한글 · 영문)는 답으로 읽지 않고 skipped 에 담는다 — 자리를 밀지 않으려고 조용히 버리지 않는다.
 */
export function parseAnswerString(text: string, want: number): ParsedAnswers {
  const answers: (number | null)[] = []
  const skipped: string[] = []
  let read = 0
  for (const ch of text) {
    if (ch === ' ' || ch === ',' || ch === '\n' || ch === '\r' || ch === '\t') continue
    const isAnswer = ch >= '1' && ch <= '5'
    if (!isAnswer && !BLANK.has(ch)) { skipped.push(ch); continue }
    read++
    if (answers.length < want) answers.push(isAnswer ? Number(ch) : null)
  }
  return { answers, read, skipped }
}

/** 이미 넣어 둔 같은 회차 · 같은 날짜의 기록 한 개 — 넣으려는 답과 얼마나 다른가 · 딸린 정보가 저장돼 있는가 */
export interface SameSheet { sessionId: string; enteredAt: string; differing: number; metaSaved: boolean }
/**
 * 넣으려는 답(1~45번 · 없으면 null)과 넣어 둔 기록들의 답을 견준다. differing = 답이 다른 문항 수(0 이면 같은 응답지).
 * 넣어 둔 기록에 응답 행이 없는 문항은 「답 없음」 으로 본다.
 */
export function sameSheets(sessions: readonly { id: string; enteredAt: string }[], responses: readonly { sessionId: string; no: number; chosen: number | null }[], answers: Readonly<Record<number, number | null>>, metaSaved: ReadonlySet<string>): SameSheet[] {
  return sessions.map((s) => {
    const mine = new Map(responses.filter((r) => r.sessionId === s.id).map((r) => [r.no, r.chosen]))
    let differing = 0
    for (let no = 1; no <= 45; no++) if ((mine.get(no) ?? null) !== (answers[no] ?? null)) differing++
    return { sessionId: s.id, enteredAt: s.enteredAt, differing, metaSaved: metaSaved.has(s.id) }
  })
}

/** 넣은 답을 5문항씩 끊어 다시 보여 주는 줄(자리 밀림을 눈으로 잡게) — 답 없음은 「–」 */
export function reviewGroups(choices: Readonly<Record<number, number | null | undefined>>, from: number, to = 45): { from: number; to: number; text: string; blank: number }[] {
  const out: { from: number; to: number; text: string; blank: number }[] = []
  for (let a = from; a <= to; a += 5) {
    const b = Math.min(to, a + 4), marks: string[] = []
    for (let no = a; no <= b; no++) marks.push(choices[no] == null ? '–' : String(choices[no]))
    out.push({ from: a, to: b, text: marks.join(' '), blank: marks.filter((m) => m === '–').length })
  }
  return out
}
/** 답을 넣지 않은 문항 번호 */
export const blankNumbers = (choices: Readonly<Record<number, number | null | undefined>>, from: number, to = 45): number[] => Array.from({ length: to - from + 1 }, (_, i) => i + from).filter((no) => choices[no] == null)

/** 채운 결과를 한 줄로 — 모자라거나 넘치거나 읽지 못한 글자가 있으면 그대로 말한다 */
export function bulkFillSays(p: ParsedAnswers, want: number, from: number): string {
  if (p.read === 0) return p.skipped.length > 0 ? '답으로 읽을 수 있는 숫자가 없어요. 1~5 와 0(답 없음)만 써 주세요.' : '숫자를 넣어 주세요.'
  const parts = [`${from}번부터 ${p.answers.length}문항을 채웠어요.`]
  if (p.read < want) parts.push(`숫자가 ${p.read}개라 ${from + p.read}번부터는 그대로예요.`)
  if (p.read > want) parts.push(`숫자가 ${p.read}개예요 — 뒤의 ${p.read - want}개는 쓰지 않았어요. 자리가 밀리지 않았는지 확인해 주세요.`)
  if (p.skipped.length > 0) parts.push(`답으로 읽지 못한 글자 ${p.skipped.length}개(${[...new Set(p.skipped)].slice(0, 5).join(' ')})는 건너뛰었어요 — 자리가 밀리지 않았는지 확인해 주세요.`)
  return parts.join(' ')
}
