// apps/web/src/lib/learner/article-practice-contract.ts
// R0 — 「읽은 같은 기사」 의 발췌문 안내 연습(/practice/article/[articleId]).
//
// 조회 RPC `article_practice_items(p_article_id)`가 허용한 검수 후보를 정답 없이 받는다. 앱은 제목 · 주제 · 빈칸 · 내용 일치만 받으며,
// 이 목록을 넓혀도 서버의 기사 · 문항 허용 목록은 바뀌지 않는다. 제출은 `submit_article_practice`, 채점은 기존 `grade_dcp_item`을 재사용한다.
// 이 모듈은 그 앞의 앱 쪽 관문이다:
//   1. 학습자가 이 기사를 **본인 글로 열었는지**(texts.source_url = 'article:<id>', start-learning.ts 마커) — 다른 기사·남의 글로 대신하지 않는다.
//   2. 선택값은 1~5 정수만 — 학습자에게 분명한 입력 경계(UX). 기존 grade_dcp_item 은 choice 누락 시 is_correct NOT NULL
//      위반으로 예외를 낸다(쓰기·정답 반환 없음 — 2026-10-27 정정, grade-null-choice-fix.proposal.sql). 오류 문구만 거칠다.
// ⚠️ 안내 연습이다 — 원문을 이미 읽은 뒤의 연습이라 독립 수행·새 자료 전이·학습 효과의 근거가 아니다.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type ArticlePracticeAccess =
  | { ok: true; articleId: string; textId: string }
  | { ok: false; reason: 'bad_article' | 'signed_out' | 'blocked_account' | 'not_opened' | 'stale_copy' | 'lookup_failed' }

export interface ArticlePracticeDeps {
  currentUserId: () => Promise<string | null>
  /** 현재 계정 상태(user_profiles.status). 없으면 null — isUsableAccount 와 같은 의미 */
  accountStatus: (userId: string) => Promise<string | null>
  /** 그 사용자가 이 기사로 만든 본인 texts 행(source_url = marker)과 저장된 본문. 없으면 null */
  findOwnArticleText: (userId: string, marker: string) => Promise<{ id: string; content: string | null } | null>
  /** 현재 기사 본문(library_articles.content). 없으면 null */
  currentArticleBody: (articleId: string) => Promise<string | null>
  /** 본문 비교용 해시(sha256 hex) — 서버에서 node:crypto 로 주입 */
  sha256: (text: string) => string
}

export function articleMarker(articleId: string): string {
  return `article:${articleId}`
}

export async function checkArticlePracticeAccess(
  articleId: unknown,
  deps: ArticlePracticeDeps,
): Promise<ArticlePracticeAccess> {
  if (typeof articleId !== 'string' || !UUID.test(articleId)) return { ok: false, reason: 'bad_article' }
  try {
    const userId = await deps.currentUserId()
    if (!userId) return { ok: false, reason: 'signed_out' }
    const status = await deps.accountStatus(userId)
    if (status === 'suspended' || status === 'deleted') return { ok: false, reason: 'blocked_account' }
    const row = await deps.findOwnArticleText(userId, articleMarker(articleId))
    if (!row) return { ok: false, reason: 'not_opened' }
    // 마커만 같고 본문이 이전 판본이면 「읽은 같은 글」 이 아니다 — 본문을 덮어쓰지 않고 따로 알린다.
    const current = await deps.currentArticleBody(articleId)
    if (!current || !row.content || deps.sha256(row.content) !== deps.sha256(current)) return { ok: false, reason: 'stale_copy' }
    return { ok: true, articleId, textId: row.id }
  } catch {
    return { ok: false, reason: 'lookup_failed' }
  }
}

/** 중심 의미 선택값 — 1~5 정수만. 누락·문자열·소수·범위 밖은 null(채점 호출 안 함). */
export function readCentralMeaningChoice(choice: unknown): number | null {
  return typeof choice === 'number' && Number.isInteger(choice) && choice >= 1 && choice <= 5 ? choice : null
}

/** 기사 어댑터가 받는 닫힌 선택지 유형. 기존 export 이름은 호출부 호환을 위해 유지한다. */
export type ArticlePracticeChoiceType = 'title' | 'topic' | 'blank' | 'content_match'

export interface CentralMeaningRow {
  id: string
  type: ArticlePracticeChoiceType
  payload: { passage: string; stem_ko: string; choices: string[]; choice_language?: string }
}

/**
 * 제안 RPC 응답 → 화면 행. **알려진 화면 필드만** 다시 조립한다(해설·정답 같은 다른 키는 따라오지 않는다).
 * 행 하나가 깨져도 다른 정상 행은 남긴다. RPC 가 이미 거르지만 앱도 같은 모양만 받는다.
 */
export function keepCentralMeaningRows(rows: unknown): CentralMeaningRow[] {
  if (!Array.isArray(rows)) return []
  const out: CentralMeaningRow[] = []
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue
    const x = r as { id?: unknown; type?: unknown; payload?: unknown }
    if (typeof x.id !== 'string' || !UUID.test(x.id) || (x.type !== 'title' && x.type !== 'topic' && x.type !== 'blank' && x.type !== 'content_match')) continue
    if (!x.payload || typeof x.payload !== 'object' || Array.isArray(x.payload)) continue
    const p = x.payload as Record<string, unknown>
    if (typeof p.passage !== 'string' || !p.passage.trim()) continue
    if (typeof p.stem_ko !== 'string' || !p.stem_ko.trim()) continue // 기존 parseItem 과 같이 묻는 말이 없으면 문항이 아니다
    if (!Array.isArray(p.choices) || p.choices.length !== 5 || !p.choices.every((c) => typeof c === 'string')) continue
    out.push({
      id: x.id,
      type: x.type,
      payload: {
        passage: p.passage,
        choices: p.choices as string[],
        stem_ko: p.stem_ko,
        ...(typeof p.choice_language === 'string' ? { choice_language: p.choice_language } : {}),
      },
    })
  }
  return out
}

/** 화면 행 → 기존 DcpPlayer 선택지 문항. 지원하는 네 유형은 밑줄 · 요약 문장을 추가하지 않는다. */
export function toDcpChoiceItem(row: CentralMeaningRow): {
  id: string
  type: ArticlePracticeChoiceType
  paragraphIdx: number
  payload: { passage: string; choices: string[]; stemKo: string; underline: null; summarySentence: null }
} {
  return {
    id: row.id,
    type: row.type,
    paragraphIdx: 0,
    payload: { passage: row.payload.passage, choices: row.payload.choices, stemKo: row.payload.stem_ko, underline: null, summarySentence: null },
  }
}

// ── Core 1 (CORE-LEARNING-FIRST-20261102 v1) — 학습자가 고른 읽기 목표 하나에 이 연습의 답을 묶는다 ──
// 학습자가 **직접 고른** 목표만 보낸다. 최신 목표를 대신 고르지 않고, 목표 달성 · 실력을 말하지 않는다.
// 서버 wrapper `submit_article_practice_with_goal`(scripts/db/r0-practice-goal-binding · 제안, 미설치일 수 있음)은
// 고른 목표의 최신 판이 이 판이고 진행 중일 때만 채점 · 기록하며, 아니면 아무 행도 남기지 않고 거부한다.

/** 고른 목표 판 — 서버가 돌려준 goalId(소문자 uuid) · revision(1 이상 정수) 그대로 */
export interface ArticleGoalSelection {
  goalId: string
  revision: number
}

const GOAL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** 선택값 모양 — 정확히 두 키 · 소문자 uuid · 1 이상 정수. 그 밖(문자열 판 · 추가 키 · 대문자)은 거부 */
export function isArticleGoalSelection(v: unknown): v is ArticleGoalSelection {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const keys = Object.keys(v).sort()
  if (keys.length !== 2 || keys[0] !== 'goalId' || keys[1] !== 'revision') return false
  const g = v as Record<string, unknown>
  return typeof g.goalId === 'string' && GOAL_UUID.test(g.goalId) && Number.isInteger(g.revision) && (g.revision as number) >= 1
}

/** 목표 쪽 거부 사유 — 각각 다시 고르게 한다(묶지 않고 보내거나 다른 목표로 바꿔 보내지 않는다) */
export type ArticleGoalRejection = 'invalid' | 'not_installed' | 'stale' | 'paused' | 'unavailable'

/**
 * F02 — 서버가 SQL 로 **이름 붙여 올린** 거부만 「되돌려졌다(행 없음)」 로 안다. 동결 인터페이스(T-0424 · T-0502)의 오류 이름 그대로.
 * 그 밖(빈 code · status 0 — postgrest-js 가 fetch/abort 실패를 이렇게 만든다 · 시간 초과 · 모르는 오류)은 서버가 이미 기록했을 수도 있으니
 * 「저장 안 됨」 이라고 말하지 않는다(isKnownSqlRollback = false → 결과 모름).
 */
export const KNOWN_SQL_ROLLBACK_MESSAGES: readonly string[] = [
  'Forbidden',
  'Bad request',
  'Bad choice',
  'Item not available',
  'Article not available',
  'Text not available',
  'Stale copy',
  'Goal not available',
  'Goal revision stale',
  'Goal not active',
  'Grade receipt invalid',
  'Presentation changed',
  'Receipt capture failed',
]

type RpcError = { code?: unknown; message?: unknown; status?: unknown } | null | undefined

/**
 * 요청이 서버(PostgREST · SQL)에서 **거부**됐는가 — 코드(SQLSTATE · PGRST*)가 있고 전송 실패 표지(status 0)가 아니다.
 * 거부면 함수 본문의 쓰기는 되돌려졌거나 시작되지 않았다(기록 없음 — 다시 제출해도 된다).
 * 코드 없는 오류(fetch 실패 · 응답 없음)는 서버가 이미 기록했을 수 있다 → 결과 모름(OUTCOME_UNKNOWN_COPY).
 */
export function isRpcRejected(error: RpcError): boolean {
  return isSqlRaised(error)
}

/** SQL 이 올린 응답인가 — SQLSTATE(빈 값 아님)가 있고, 전송 실패 표지(status 0)가 아니다 */
function isSqlRaised(error: RpcError): boolean {
  if (!error) return false
  const code = typeof error.code === 'string' ? error.code : ''
  if (!code) return false
  return !(typeof error.status === 'number' && error.status === 0)
}

/** 이름 있는 SQL 거부(전체 롤백)인가 — 메시지가 목록의 이름과 정확히 같을 때만 */
export function isKnownSqlRollback(error: RpcError): boolean {
  if (!isSqlRaised(error)) return false
  const message = typeof error!.message === 'string' ? error!.message.trim() : ''
  return KNOWN_SQL_ROLLBACK_MESSAGES.includes(message)
}

/** PostgREST 의 「없는 함수」 — 실행 전에 거부되므로 쓰기가 일어나지 않았다 */
export function isMissingRpcFunction(error: RpcError): boolean {
  const code = typeof error?.code === 'string' ? error.code : ''
  return code === 'PGRST202' || code === '42883'
}

/** 제출 RPC 오류 → 목표 쪽 사유. 없는 함수 · 이름 있는 목표 거부만 — 그 밖이면 null */
export function classifyGoalSubmitError(error: RpcError): ArticleGoalRejection | null {
  if (!error) return null
  // PostgREST: 없는 함수 → PGRST202 / 42883 — 설치 전이다(대신 묶지 않은 제출로 바꾸지 않는다)
  if (isMissingRpcFunction(error)) return 'not_installed'
  if (!isKnownSqlRollback(error)) return null
  const message = (error.message as string).trim()
  if (message === 'Goal revision stale') return 'stale'
  if (message === 'Goal not active') return 'paused'
  if (message === 'Goal not available') return 'unavailable'
  return null
}

/** F02 — 결과를 모름(서버가 기록했을 수도 있음). 성공 · 저장 안 됨 어느 쪽도 말하지 않고, 같은 답을 바로 다시 보내지 않게 알린다 */
export const OUTCOME_UNKNOWN_COPY = '제출한 답이 저장됐는지 확인하지 못했어요. 같은 답을 바로 다시 보내면 두 번 기록될 수 있어요.'

/** 서버가 돌려준 goal 이 보낸 선택과 정확히 같은가 — 같을 때만 「이 목표로 기록됨」 을 말한다 */
export function goalEchoMatches(data: unknown, selection: ArticleGoalSelection): boolean {
  const goal = (data as { goal?: unknown } | null)?.goal
  return isArticleGoalSelection(goal) && goal.goalId === selection.goalId && goal.revision === selection.revision
}

/** 목표 쪽 거부 문구 — 저장되지 않았음을 분명히 하고 다시 고르게 한다 */
export const GOAL_REJECTION_COPY: Record<ArticleGoalRejection, string> = {
  invalid: '고른 목표를 확인하지 못했어요. 이 답은 저장되지 않았어요. 목표를 다시 골라 주세요.',
  not_installed: '목표에 묶어 기록하는 기능이 아직 준비되지 않았어요. 이 답은 저장되지 않았어요. 목표 없이 연습할 수 있어요.',
  stale: '고른 목표가 그 사이 바뀌었어요. 이 답은 저장되지 않았어요. 목표를 다시 골라 주세요.',
  paused: '고른 목표가 멈춤 상태예요. 이 답은 저장되지 않았어요. 목표를 다시 골라 주세요.',
  unavailable: '고른 목표를 지금 쓸 수 없어요. 이 답은 저장되지 않았어요. 목표를 다시 골라 주세요.',
}

// ── F03 — 학습자에게 **처음 보인** 공개 제시를 그대로 묶어 보낸다 ──
// 제출 때 새로 읽은 제시로 바꿔 넣지 않는다(A 를 보고 고른 답이 B 로 채점 · 기록되지 않게). 공개 필드만 — 정답 · 해설 · 점수 없음.

/** 화면에 보인 공개 제시(article_practice_items payload 의 공개 필드 그대로) */
export interface ArticlePresentation {
  passage?: string
  stem_ko?: string
  choices?: string[]
  choice_language?: string
}

const PRESENTATION_KEYS = ['passage', 'stem_ko', 'choices', 'choice_language'] as const

/** 정확한 공개 모양인가 — 아는 키만 · 문자열 · 선택지 1~5개 문자열. 그 밖(정답 · 해설 같은 키 포함)은 거부 */
export function isArticlePresentation(v: unknown): v is ArticlePresentation {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const o = v as Record<string, unknown>
  const keys = Object.keys(o)
  if (keys.length === 0 || !keys.every((k) => (PRESENTATION_KEYS as readonly string[]).includes(k))) return false
  for (const k of ['passage', 'stem_ko', 'choice_language'] as const) if (k in o && typeof o[k] !== 'string') return false
  if ('choices' in o && !(Array.isArray(o.choices) && o.choices.length >= 1 && o.choices.length <= 5 && o.choices.every((c) => typeof c === 'string'))) return false
  return true
}

/** 조회 행 payload → 공개 제시. 공개 아닌 키가 섞여 있으면 null(그대로 내보내지도 줄여 쓰지도 않는다) */
export function publicPresentation(raw: unknown): ArticlePresentation | null {
  return isArticlePresentation(raw) ? (JSON.parse(JSON.stringify(raw)) as ArticlePresentation) : null
}

function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canonical(o[k])}`).join(',')}}`
  }
  return JSON.stringify(v)
}

/** 같은 제시인가 — jsonb 동치(키 순서 무시 · 선택지 순서 · 글자는 그대로 비교) */
export function samePresentation(a: ArticlePresentation, b: ArticlePresentation): boolean {
  return canonical(a) === canonical(b)
}
