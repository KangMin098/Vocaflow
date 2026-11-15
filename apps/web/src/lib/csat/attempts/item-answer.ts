// apps/web/src/lib/csat/attempts/item-answer.ts
//
// 기출 문항 「판단 먼저」 근거 기록(task_key `item-answer`) — 읽기 계약. 정본: 00_COMMON §2·§3 (2026-11-14).
//   저장: learning_task_attempts(표 변경 없음) · learning_attempt_submit 이 그대로 받는다(task_key 허용 목록 없음,
//   activity theater · phase practice/transfer/delayed · help independent 모두 CHECK 통과 — 2026-11-14 DB 실측).
//   판정에는 문항 · 단계마다 **첫 독립 시도**만 쓴다(DB 뷰 learning_first_attempts 의 실효 도움 수준).
//   상태는 저장하지 않고 계산한다. 시각은 주입한다(시계를 직접 읽지 않는다).
//   트랙 B 는 이 파일의 export 타입 · 함수 시그니처에만 의존한다.
import type { SupabaseClient } from '@supabase/supabase-js'

import type { ExposureRow } from '../bridge/exposure-consumer'

export const ITEM_ANSWER_TASK_KEY = 'item-answer' as const

export type ItemAnswerPhase = 'practice' | 'transfer' | 'delayed'
export type ItemAnswerOrigin = 'app' | 'exam'

/** learning_task_attempts.response 의 모양 — `src` 는 적용 · 재확인 시도가 출발한 원 문항(그 밖은 생략) */
export interface ItemAnswerResponse {
  choice: 1 | 2 | 3 | 4 | 5
  evidenceSentence: number | null
  origin: ItemAnswerOrigin
  dxSession: string | null
  /** 서버 채점: 짚은 근거 문장이 정답 근거 문장 중 하나인가(문장을 안 짚었거나 근거 자료가 없으면 null) */
  evidenceMatch?: boolean | null
  /** 적용 · 재확인 진입의 원 문항 id(`2026#34`) */
  src?: string | null
  /** 확신도(S6 · S7) — 종이 응답지의 표시와 같은 낱말. 시험 기록에서 온 판단은 응답지 표시를 그대로 옮긴다(다시 묻지 않는다). 없으면 칸이 없다 */
  confidence?: 'sure' | 'unsure' | 'guess' | 'timeout'
  /** 실제로 푼 때 · 입력한 때(ISO) — 트랙 B 의 기록 모양과 같은 이름. 앱에서 바로 푼 것은 둘이 같다. 시험 기록 채움은 takenAt 이 시험 시점 */
  takenAt?: string
  enteredAt?: string
}

/** 첫 독립 시도 한 줄 */
export interface ItemAnswer {
  attemptId: string
  itemRef: string
  phase: ItemAnswerPhase
  isCorrect: boolean
  choice: ItemAnswerResponse['choice']
  evidenceSentence: number | null
  evidenceMatch: boolean | null
  origin: ItemAnswerOrigin
  src: string | null
  answeredAt: string
}

export type ItemState =
  | 'unattempted' // 풀지 않음
  | 'correct' // 맞힘(대조 · 적용 전)
  | 'wrong_uncontrasted' // 틀림 · 대조 전
  | 'contrasted' // 틀린 뒤 정답 근거를 봄
  | 'applied' // 이 문항에서 출발한 적용 문항을 독립 제출함
  | 'delayed_passed' // 이 문항에서 출발한 재확인 문항을 맞힘
  | 'viewed_first' // 해설 · 정답을 먼저 봄 — 판정 제외

export type LoadItemAnswers =
  | { status: 'ok'; answers: ItemAnswer[] }
  | { status: 'error' }

const CHOICES = new Set([1, 2, 3, 4, 5])
const PHASES = new Set<ItemAnswerPhase>(['practice', 'transfer', 'delayed'])
/** 서버가 한 번에 주는 최대 행 수(PostgREST 기본 상한) — 그 단위로 끊어 끝까지 읽는다 */
const PAGE = 1000
const MAX_PAGES = 30

type Row = Record<string, unknown>

/** 응답 jsonb 를 검사해 읽는다 — 모양이 어긋나면 null(그 시도는 판정에 쓰지 않는다) */
export function parseItemAnswerResponse(v: unknown): ItemAnswerResponse | null {
  if (!v || typeof v !== 'object') return null
  const r = v as Row
  if (typeof r.choice !== 'number' || !CHOICES.has(r.choice)) return null
  if (r.origin !== 'app' && r.origin !== 'exam') return null
  const ev = r.evidenceSentence
  if (ev !== null && ev !== undefined && !(typeof ev === 'number' && Number.isInteger(ev) && ev >= 0)) return null
  return {
    choice: r.choice as ItemAnswerResponse['choice'],
    evidenceSentence: typeof ev === 'number' ? ev : null,
    origin: r.origin,
    dxSession: typeof r.dxSession === 'string' ? r.dxSession : null,
    evidenceMatch: typeof r.evidenceMatch === 'boolean' ? r.evidenceMatch : null,
    src: typeof r.src === 'string' && r.src.length > 0 ? r.src : null,
  }
}

/**
 * 첫 독립 시도 목록. db = 학습자 세션 클라이언트(RLS 본인 행) 또는 서버 클라이언트 + 확인된 userId.
 * 실효 도움 수준이 independent 가 아닌 시도는 뺀다. 조회 실패 · 잘림은 error(빈 목록으로 보지 않는다).
 * 합성 계정의 기록도 본인 화면에는 같은 기준으로 읽힌다(DECISIONS 2026-10-11 「합성 계정도 본인 판정은 같은 기준」) —
 * 합성 제외는 여러 학습자를 모으는 지표 조회(A7)에서 한다.
 * 뷰의 timing_uncertain 은 거르지 않는다 — 제출 라우트가 시도를 저장한 **뒤에만** 해설을 내보내므로(같은 요청 · 서버 순서)
 * 해설 열람이 판단 직후 2분 안에 찍히는 것이 정상 경로다. 「이미 본 문항」 은 라우트가 저장 전에 거른다(answer-server priorExposure).
 * 첫 시도 목록은 고유 키(attempt_id) 커서로 끝까지 읽는다(2026-11-14 A6 — 예전의 2,000건 상한은 실제로는 서버의 1,000행 상한에 걸려
 * 기록이 많은 학습자에게 늘 error 였다). OFFSET 을 쓰지 않는다. 30쪽(3만 건)을 넘으면 error.
 */
export async function loadItemAnswers(db: SupabaseClient, userId: string): Promise<LoadItemAnswers> {
  const all: Row[] = []
  let cursor: string | number | null = null
  let done = false
  for (let page = 0; page < MAX_PAGES && !done; page++) {
    let q = db.from('learning_first_attempts')
      .select('attempt_id, item_ref, phase, is_correct, help_level, answered_at')
      .eq('user_id', userId).eq('task_key', ITEM_ANSWER_TASK_KEY)
    if (cursor != null) q = q.gt('attempt_id', cursor)
    const res = await q.order('attempt_id', { ascending: true }).limit(PAGE)
    if (res.error || !Array.isArray(res.data)) return { status: 'error' }
    const got = res.data as Row[]
    all.push(...got)
    if (got.length < PAGE) done = true
    else {
      const last = got[got.length - 1].attempt_id
      if (typeof last !== 'string' && typeof last !== 'number') return { status: 'error' }
      cursor = last
    }
  }
  if (!done) return { status: 'error' }
  const rows = all.filter((r) => r.help_level === 'independent'
    && typeof r.item_ref === 'string' && PHASES.has(r.phase as ItemAnswerPhase) && typeof r.is_correct === 'boolean')
  if (rows.length === 0) return { status: 'ok', answers: [] }
  const ids = rows.map((r) => String(r.attempt_id))
  const responses = new Map<string, unknown>()
  for (let i = 0; i < ids.length; i += 200) {
    const res = await db.from('learning_task_attempts').select('id, response').eq('user_id', userId).in('id', ids.slice(i, i + 200))
    if (res.error || !Array.isArray(res.data)) return { status: 'error' }
    for (const r of res.data as Row[]) responses.set(String(r.id), r.response)
  }
  const answers: ItemAnswer[] = []
  for (const r of rows) {
    const resp = parseItemAnswerResponse(responses.get(String(r.attempt_id)))
    if (!resp) continue
    answers.push({
      attemptId: String(r.attempt_id),
      itemRef: r.item_ref as string,
      phase: r.phase as ItemAnswerPhase,
      isCorrect: r.is_correct as boolean,
      choice: resp.choice,
      evidenceSentence: resp.evidenceSentence,
      evidenceMatch: resp.evidenceMatch ?? null,
      origin: resp.origin,
      src: resp.src ?? null,
      answeredAt: String(r.answered_at),
    })
  }
  answers.sort((a, b) => a.answeredAt.localeCompare(b.answeredAt))
  return { status: 'ok', answers }
}

const ms = (iso: string) => Date.parse(iso)

/**
 * 한 문항의 상태. attempts = loadItemAnswers 결과 전체(적용 · 재확인은 src 로 원 문항에 묶인다),
 * exposures = 노출 원장(answer_direct · decisive_hint). now 이후 시각의 기록은 아직 없는 것으로 본다.
 */
export function itemStateOf(itemRef: string, attempts: readonly ItemAnswer[], exposures: readonly ExposureRow[], now: Date): ItemState {
  const t = now.getTime()
  const seen = (iso: string) => Number.isFinite(ms(iso)) && ms(iso) <= t
  const own = attempts.find((a) => a.itemRef === itemRef && a.phase === 'practice' && seen(a.answeredAt))
  const exp = exposures.filter((e) => e.itemRef === itemRef && seen(e.receivedAt)).map((e) => ms(e.receivedAt))
  if (!own) return exp.length > 0 ? 'viewed_first' : 'unattempted'
  // 같은 원 문항에서 출발한 적용 · 재확인(독립 첫 시도)
  const derived = attempts.filter((a) => a.src === itemRef && a.itemRef !== itemRef && seen(a.answeredAt) && ms(a.answeredAt) >= ms(own.answeredAt))
  if (derived.some((a) => a.phase === 'delayed' && a.isCorrect)) return 'delayed_passed'
  if (derived.some((a) => a.phase === 'transfer')) return 'applied'
  if (own.isCorrect) return 'correct'
  return exp.some((x) => x >= ms(own.answeredAt)) ? 'contrasted' : 'wrong_uncontrasted'
}

/** 초기 재확인 간격(일): 틀림 1 · 맞혔지만 근거 불일치(또는 근거 미확인) 3 · 맞고 근거 일치 7 */
export function reviewIntervalDays(a: Pick<ItemAnswer, 'isCorrect' | 'evidenceMatch'>): 1 | 3 | 7 {
  if (!a.isCorrect) return 1
  return a.evidenceMatch === true ? 7 : 3
}

/** 원 문항의 재확인 예정 시각(ISO). 처음 시도가 없거나 이미 재확인을 맞혔으면 null */
export function nextReviewAt(itemRef: string, attempts: readonly ItemAnswer[]): string | null {
  const own = attempts.find((a) => a.itemRef === itemRef && a.phase === 'practice')
  if (!own || !Number.isFinite(ms(own.answeredAt))) return null
  if (attempts.some((a) => a.src === itemRef && a.phase === 'delayed' && a.isCorrect)) return null
  return new Date(ms(own.answeredAt) + reviewIntervalDays(own) * 86_400_000).toISOString()
}
