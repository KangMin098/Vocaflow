// apps/web/src/lib/csat/map/v5/sheet-input.ts
//
// 응답지 입력을 줄이는 순수 함수(S13 §1-3) — 답 45개를 하나씩 누르지 않고 숫자열로 넣는다.
// 여기서는 글자를 답으로 바꾸기만 한다. 채점 · 저장은 기존 경로 그대로다(화면이 고른 답을 그대로 보낸다).

import { parseExamId } from '@/lib/csat/exam-id'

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

/** 자릿수가 문항 수와 다를 때 하는 말(모자랄 때 · 넘칠 때 · 저장 전 확인이 같은 말을 쓴다 — S22) */
export const SHIFT_ASK = '한 칸씩 밀렸을 수 있어요 — 몇 번부터인지 확인해 주세요.'
/** 한꺼번에 넣은 숫자의 수가 문항 수와 다른가 — 다르면 저장 전에 한 번 묻는다 */
export const bulkMismatch = (read: number | null, want: number): boolean => read !== null && read > 0 && read !== want

/**
 * 그 시험을 볼 수 있었던 가장 이른 날(S22) — 「실제로 본 날짜」 의 아래 끝.
 * 회차 id 에서 아는 것은 치른 해와 달까지다(날은 모른다) → 그 달의 1일. 수능은 11월, 모의평가 · 학력평가는 id 의 달.
 * id 를 읽지 못하면 null(아래 끝을 두지 않는다 — 지어내지 않는다).
 */
export function earliestTakenDate(examId: string): string | null {
  const p = parseExamId(examId)
  return p ? `${p.examYear}-${String(p.month).padStart(2, '0')}-01` : null
}
/** 본 날짜가 그 시험보다 앞서면 까닭을 말하는 문장, 괜찮으면 null */
export function tooEarlySays(examId: string, takenAt: string, label?: string | null): string | null {
  const first = earliestTakenDate(examId)
  if (!first || !/^\d{4}-\d{2}-\d{2}$/.test(takenAt) || takenAt >= first) return null
  const [y, mo] = first.split('-').map(Number)
  return `${label ?? '이 시험'} — ${y}년 ${mo}월에 치른 시험이에요. 그보다 앞선 날짜에는 볼 수 없었어요. 「실제로 본 날짜」 를 확인해 주세요.`
}

/** 서울 날짜(YYYY-MM-DD) — 계산 기준 시각(ISO)에서. 시각은 부르는 쪽이 준다 */
export const seoulDay = (iso: string): string | null => {
  const t = Date.parse(iso)
  return Number.isNaN(t) ? null : new Date(t + 9 * 3_600_000).toISOString().slice(0, 10)
}
/** 본 날짜가 오늘(계산 기준 시각의 서울 날짜)보다 뒤면 까닭을 말하는 문장, 괜찮으면 null(작업 F · E2E-B-3 — 전에는 「입력 형식이 맞지 않아요」 만 보였다) */
export function tooLateSays(takenAt: string, nowIso: string): string | null {
  const today = seoulDay(nowIso)
  if (!today || !/^\d{4}-\d{2}-\d{2}$/.test(takenAt) || takenAt <= today) return null
  const [y, m, d] = takenAt.split('-').map(Number)
  return `본 날짜(${y}년 ${m}월 ${d}일)가 오늘보다 뒤예요. 시험을 실제로 본 날을 넣어 주세요.`
}

/** 넣던 응답지(S22) — 새로 고쳐도 되살리려고 브라우저(이 탭)에만 잠깐 둔다. 서버에는 저장 전까지 아무것도 보내지 않는다 */
export interface SheetDraft {
  basis: string; examId: string; scope: 'full' | 'reading'; takenAt: string; takenTime: string
  choices: Record<number, number | null>; marks: Record<number, string>; seen: Record<number, boolean>
  marksAsked: boolean; finished: 'yes' | 'no' | ''; through: string; reportScore: string; reportGrade: string; bulkRead: number | null
}
export const SHEET_DRAFT_KEY = 'vf.csat-goal.sheet-draft.v1'
/** 남겨 둘 만한 것이 있는가 — 회차를 골랐거나 답을 하나라도 넣었을 때만 */
export const draftWorthKeeping = (d: Pick<SheetDraft, 'examId' | 'choices'>): boolean => d.examId !== '' || Object.values(d.choices).some((v) => v !== null && v !== undefined)
/** 임시 보관 글을 읽는다 — 꼴이 맞지 않거나 다른 기준에서 넣던 것이면 버린다(null) */
export function readSheetDraft(raw: string | null, basis: string): SheetDraft | null {
  if (!raw) return null
  try {
    const d = JSON.parse(raw) as Partial<SheetDraft>
    if (!d || typeof d !== 'object' || d.basis !== basis || typeof d.examId !== 'string' || typeof d.choices !== 'object' || d.choices === null) return null
    const choices: Record<number, number | null> = {}
    for (const [no, v] of Object.entries(d.choices)) { const n = Number(no); if (Number.isInteger(n) && n >= 1 && n <= 45 && (v === null || (typeof v === 'number' && v >= 1 && v <= 5))) choices[n] = v }
    const draft: SheetDraft = { basis, examId: d.examId, scope: d.scope === 'reading' ? 'reading' : 'full', takenAt: typeof d.takenAt === 'string' ? d.takenAt : '', takenTime: typeof d.takenTime === 'string' ? d.takenTime : '', choices,
      marks: d.marks && typeof d.marks === 'object' ? d.marks : {}, seen: d.seen && typeof d.seen === 'object' ? d.seen : {}, marksAsked: d.marksAsked === true, finished: d.finished === 'yes' || d.finished === 'no' ? d.finished : '',
      through: typeof d.through === 'string' ? d.through : '', reportScore: typeof d.reportScore === 'string' ? d.reportScore : '', reportGrade: typeof d.reportGrade === 'string' ? d.reportGrade : '', bulkRead: typeof d.bulkRead === 'number' ? d.bulkRead : null }
    return draftWorthKeeping(draft) ? draft : null
  } catch { return null }
}

/** 채운 결과를 한 줄로 — 모자라거나 넘치거나 읽지 못한 글자가 있으면 그대로 말한다 */
export function bulkFillSays(p: ParsedAnswers, want: number, from: number): string {
  if (p.read === 0) return p.skipped.length > 0 ? '답으로 읽을 수 있는 숫자가 없어요. 1~5 와 0(답 없음)만 써 주세요.' : '숫자를 넣어 주세요.'
  const parts = [`${from}번부터 ${p.answers.length}문항을 채웠어요.`]
  if (p.read < want) parts.push(`숫자가 ${p.read}개라 ${from + p.read}번부터는 그대로예요. ${SHIFT_ASK}`)
  if (p.read > want) parts.push(`숫자가 ${p.read}개예요 — 뒤의 ${p.read - want}개는 쓰지 않았어요. ${SHIFT_ASK}`)
  if (p.skipped.length > 0) parts.push(`답으로 읽지 못한 글자 ${p.skipped.length}개(${[...new Set(p.skipped)].slice(0, 5).join(' ')})는 건너뛰었어요 — 자리가 밀리지 않았는지 확인해 주세요.`)
  return parts.join(' ')
}

// ── 저장 실패 뒤 다시 저장(S53) ────────────────────────────────────────────────
/** 저장 요청이 서버에 닿지 못했을 때(연결 끊김 · 시간 초과) — 브라우저의 영어 메시지(「Failed to fetch」) 대신 */
export const OFFLINE_SAYS = '연결이 끊겨 저장하지 못했어요. 잠시 뒤 다시 저장해 주세요.'
/** 실패한 저장 단추 옆에 붙이는 말 — 넣은 것은 화면에 그대로 있다 */
export const KEPT_SAYS = '넣은 것은 이 화면에 그대로 있어요 — 고칠 것이 있으면 고친 뒤 다시 저장해 주세요.'

type Post = (body: Record<string, unknown>, url?: string) => Promise<Record<string, unknown>>
/** 같은 내용으로 보낸 기록 — key: 요청 키(서버가 이 키로 한 번만 저장한다) · posted: 응답지 저장을 한 번 보냈다(결과 모름 포함) · saved: 저장된 응답 */
export interface SentSheet { sig: string; key: string; posted?: true; saved?: Record<string, unknown> }
export interface SheetSend { examId: string; takenAt: string; choices: Record<number, number | null>; flags: Record<number, string>; meta: Record<string, unknown> }

/** 같은 내용이면 같은 요청 키 — 점수만 넣기처럼 한 번에 끝나는 저장도 다시 눌러 두 번 들어가지 않게 */
export function keyFor(sent: { current: { sig: string; key: string } | null }, sig: string, newKey: () => string): string {
  if (sent.current?.sig !== sig) sent.current = { sig, key: newKey() }
  return sent.current.key
}

/**
 * 응답지 저장(세 걸음: 같은 기록 확인 → 응답지 → 딸린 정보). 실패한 뒤 같은 내용으로 다시 누르면
 *   - 응답지를 이미 한 번 보냈으면(서버에 닿았는지 모름) 같은 기록 확인을 건너뛰고 같은 요청 키로 다시 보낸다 — 서버는 처음 저장한 기록을 돌려준다(「이미 넣은 기록이에요」 를 잘못 묻지 않는다)
 *   - 응답지는 저장됐고 딸린 정보만 실패했으면 딸린 정보만 다시 보낸다
 * 내용(회차 · 날짜 · 답 · 표시)이 바뀌면 처음부터(새 요청 키).
 */
export async function sendSheet(post: Post, sent: { current: SentSheet | null }, s: SheetSend, newKey: () => string): Promise<{ kind: 'same'; existing: SameSheet[] } | { kind: 'saved'; saved: Record<string, unknown> }> {
  keyFor(sent, JSON.stringify([s.examId, s.takenAt, s.choices, s.flags]), newKey)
  const cur = sent.current!
  if (!cur.saved) {
    if (!cur.posted) {
      // 같은 학습자 · 같은 회차 · 같은 실제 날짜의 기록이 이미 있으면 새로 만들지 않는다(다른 날 다시 본 것은 날짜가 달라 따로 들어간다)
      const pre = (await post({ action: 'sheet_precheck', examId: s.examId, takenAt: s.takenAt, choices: s.choices })) as { existing?: SameSheet[] }
      if (pre.existing && pre.existing.length > 0) return { kind: 'same', existing: pre.existing }
      cur.posted = true
    }
    cur.saved = await post({ examId: s.examId, mode: 'live', takenAt: s.takenAt, clientKey: cur.key, choices: s.choices, flags: s.flags }, '/api/csat/diagnosis/sessions')
  }
  await post({ action: 'record_meta', sessionId: cur.saved.sessionId, ...s.meta })
  return { kind: 'saved', saved: cur.saved }
}
