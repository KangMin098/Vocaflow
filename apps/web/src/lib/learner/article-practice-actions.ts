// apps/web/src/lib/learner/article-practice-actions.ts
// R0 — 읽은 같은 기사의 중심 의미 안내 연습: 서버 loader · 제출(/practice/article/[articleId]).
//
// 조회 RPC `article_practice_items` · 제출 `submit_article_practice` 는 2026-10-28 사용자 승인으로 적용됐다
// (migration 20261027201035 · 20261027201103 — 검수한 VOA Lincoln 2문항만). 없으면 「설치 대기」 로 돌려준다 — 레벨 풀·다른 원문으로 대신하지 않는다.
// ⚠️ 문맥 고정: loader 가 확인한 계정 · 본인 글(textId)을 화면이 들고 있다가 제출 때 그대로 돌려준다. 제출은 지금 계정이
//   그 계정이고 지금 찾은 본인 글이 그 글일 때만 RPC 를 부른다 — 계정이 바뀐 뒤 B 의 같은 기사 글을 다시 찾아 A 화면의 답에 묶지 않는다(Codex 반례).
// 제출은 매번 같은 관문(본인 글·현재 판본·계정)과 「지금 그 기사의 후보인가」 를 다시 보고, 선택 1~5 만 기존
// 서버 wrapper submit_article_practice(행 잠금 · 현재성 재확인 → 기존 grade_dcp_item)에 넘긴다. 실패는 오답이 아니다.

'use server'

import { createHash } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { DcpGradeFailed, DcpGradeOk, DcpGradeResult } from '@/lib/learner/dcp'
import { createClient } from '@/lib/supabase/server'
import { reviewedArticleEvidence } from './reviewed-article-evidence'

import {
  GOAL_REJECTION_COPY,
  checkArticlePracticeAccess,
  OUTCOME_UNKNOWN_COPY,
  classifyGoalSubmitError,
  isKnownSqlRollback,
  isMissingRpcFunction,
  isArticlePresentation,
  publicPresentation,
  samePresentation,
  type ArticlePresentation,
  goalEchoMatches,
  isArticleGoalSelection,
  keepCentralMeaningRows,
  readCentralMeaningChoice,
  toDcpChoiceItem,
  type ArticleGoalRejection,
  type ArticleGoalSelection,
  type ArticlePracticeAccess,
  type ArticlePracticeDeps,
} from './article-practice-contract'

/**
 * 기사 연습 제출 결과 — 기존 채점 결과에 목표 묶음 상태만 덧붙인다(Core 1).
 * - 성공 + goalBinding 'confirmed' = 서버가 같은 시도 영수증과 함께 **보낸 그 목표 · 판**을 돌려줬다(그때만 목표를 말한다)
 * - 성공 + 'unconfirmed' = 채점 · 기록은 됐지만 돌려준 목표가 보낸 것과 다르거나 없다 — 목표를 말하지 않는다
 * - 실패 + goalRejected = 목표 쪽 거부 · 설치 전 — 서버는 행을 남기지 않는다. 다시 고르게 한다(묶지 않은 제출로 바꾸지 않는다)
 */
export type ArticlePracticeGradeResult =
  | (DcpGradeOk & {
      goalBinding?: { state: 'confirmed'; goal: ArticleGoalSelection } | { state: 'unconfirmed' }
      /**
       * Core 2 — 이 답의 지난 기록(영수증). 응답의 receipt.attemptId 가 같은 응답의 attempt_id 와 정확히 같을 때만 있다.
       * 없으면(구 제출 경로 · 영수증 없는 응답) 기록 링크 · 「기록됨」 을 말하지 않는다.
       */
      receipt?: { attemptId: string }
    })
  | (DcpGradeFailed & {
      goalRejected?: ArticleGoalRejection
      /** Core 2 — 보인 문항이 그 사이 바뀌어 서버가 채점 · 기록 없이 거부했다. 같은 답을 다시 보내지 말고 문항을 다시 연다 */
      presentationChanged?: true
      /** F02 — 전송 실패 · 모르는 오류: 서버가 이미 기록했을 수도 있다. 성공도 「저장 안 됨」 도 아니다(목표 · 화면을 바꾸지 않는다) */
      outcomeUnknown?: true
    })

/**
 * 「단어를 몰랐어요」 의 단어 출처 — 서버가 정한다(클라이언트가 기사 · 세트를 지정하지 않는다).
 * set = 그 기사의 발행 library_article 세트(Reader layout §4.7 과 같은 조회) · text = 실제로 세트 없음 · unknown = 조회 실패.
 */
export type ArticleVocabSource = { kind: 'set'; setId: string } | { kind: 'text' } | { kind: 'unknown' }

export type ArticlePracticeLoad =
  | {
      ok: true
      textId: string
      ownerId: string
      items: ReturnType<typeof toDcpChoiceItem>[]
      vocab: ArticleVocabSource
      /**
       * 「읽은 글 참고」(T-0207) — 관문이 해시로 현재 판본과 같다고 확인한 **그 본인 글 본문**(새 조회 없음). 비었으면 null.
       * 관문 계정과 마지막 확인 계정이 같을 때만 성공하므로 다른 계정에게 실리지 않는다.
       */
      readingText: string | null
      /**
       * F03 — 문항마다 이 로드가 받은 **공개 제시**(article_practice_items payload 의 공개 필드). 화면은 이것을 보이고,
       * 제출 때 그대로 돌려보낸다(서버가 지금 제시와 잠금 아래 비교한다). 공개 아닌 키가 섞인 문항은 빠진다(영수증 없이 제출).
       */
      presentations: Record<string, ArticlePresentation>
    }
  | {
      ok: false
      reason: Exclude<ArticlePracticeAccess, { ok: true }>['reason'] | 'not_installed' | 'query_failed' | 'no_items'
      /**
       * 읽던 글 복귀(T-0206) — 본인 글 · 현재 판본 · 계정 관문을 **통과한 뒤** 후보 조회만 실패했을 때(not_installed · query_failed · no_items)
       * 서버가 확인한 그 본인 글 id. 관문 실패 · 지금 계정 미확인에는 없다(주소 · referer 로 추정하지 않는다).
       */
      returnTextId?: string
    }

function depsFor(client: SupabaseClient): ArticlePracticeDeps {
  return {
    // 세션 없음(AuthSessionMissingError)만 확정 비로그인이다. 다른 오류는 함께 온 user 가 있어도 던진다 —
    //   관문(checkArticlePracticeAccess)의 catch 가 lookup_failed 로 바꾸고 다른 조회를 하지 않는다(T-0497)
    currentUserId: async () => {
      const { data, error } = await client.auth.getUser()
      if (error && (error as { name?: string }).name !== 'AuthSessionMissingError') throw error
      return data.user?.id ?? null
    },
    accountStatus: async (userId) => {
      // 조회 실패는 「프로필 없음」 이 아니다 — 던져서 lookup_failed 로 간다
      const { data, error } = await client.from('user_profiles').select('status').eq('user_id', userId).maybeSingle()
      if (error) throw error
      return (data as { status?: string } | null)?.status ?? null
    },
    findOwnArticleText: async (userId, marker) => {
      // 같은 마커의 본인 글이 둘 이상일 수 있다(start-learning 의 SELECT→INSERT 경합) — maybeSingle 은 그때 오류(lookup_failed)라
      //   연습이 통째로 막혔다. start-learning 과 같은 규칙으로 가장 오래된 행(정본)을 쓴다. 조회 오류는 그대로 던진다
      const { data: rows, error } = await client.from('texts').select('id').eq('user_id', userId).eq('source_url', marker).order('created_at', { ascending: true }).limit(1)
      if (error) throw error
      const row = Array.isArray(rows) ? rows[0] : null
      if (!row || typeof (row as { id?: unknown }).id !== 'string') return null
      const id = (row as { id: string }).id
      // 본문은 기존 본문 계약(get_chapter_content · auth.uid 와 text 소유 확인)으로 읽는다
      const { data: content, error: cErr } = await client.rpc('get_chapter_content', { p_text_id: id })
      if (cErr) throw cErr
      return { id, content: (content as string | null) ?? null }
    },
    currentArticleBody: async (articleId) => {
      const { data, error } = await client.from('library_articles').select('content').eq('id', articleId).maybeSingle()
      if (error) throw error
      return (data as { content?: string } | null)?.content ?? null
    },
    sha256: (t) => createHash('sha256').update(t, 'utf8').digest('hex'),
  }
}

async function candidates(client: SupabaseClient, articleId: string): Promise<ArticlePracticeLoad> {
  return (await fetchCandidates(client, articleId)).load
}

/**
 * 후보 조회 — 화면 행과 함께, Core 2 영수증 제출(p_presented)에 넣을 **받은 그대로의 payload 객체**를 문항 id 로 남긴다.
 * 서버가 잠금 아래 현재 제시와 jsonb 로 그대로 비교하므로 고쳐 쓰거나 다시 조립하지 않는다.
 */
async function fetchCandidates(client: SupabaseClient, articleId: string): Promise<{ load: ArticlePracticeLoad; presented: Map<string, unknown> }> {
  const presented = new Map<string, unknown>()
  const { data, error } = await client.rpc('article_practice_items', { p_article_id: articleId })
  if (error) {
    // PostgREST: 없는 함수 → PGRST202 / 42883. 설치 대기를 「문항 없음」 과 섞지 않는다.
    const code = (error as { code?: string }).code
    return { load: { ok: false, reason: code === 'PGRST202' || code === '42883' ? 'not_installed' : 'query_failed' }, presented }
  }
  if (Array.isArray(data)) {
    for (const r of data) {
      const row = r as { id?: unknown; payload?: unknown } | null
      if (row && typeof row.id === 'string' && row.payload && typeof row.payload === 'object' && !Array.isArray(row.payload)) presented.set(row.id, row.payload)
    }
  }
  const items = keepCentralMeaningRows(data).map(toDcpChoiceItem)
  if (items.length === 0) return { load: { ok: false, reason: 'no_items' }, presented }
  const presentations: Record<string, ArticlePresentation> = {}
  for (const it of items) {
    const p = publicPresentation(presented.get(it.id))
    if (p) presentations[it.id] = p
  }
  return { load: { ok: true, textId: '', ownerId: '', items, vocab: { kind: 'unknown' }, readingText: null, presentations }, presented }
}

/** PostgREST 의 「없는 함수」 — 실행 전에 거부되므로 쓰기가 일어나지 않았다(이 경우에만 다른 경로를 고려한다) */
function isMissingFunction(error: unknown): boolean {
  return isMissingRpcFunction(error as Parameters<typeof isMissingRpcFunction>[0])
}

/** 영수증 제출의 「보인 문항이 바뀜」 — 전체 롤백(행 없음) */
function isPresentationChanged(error: unknown): boolean {
  // SQL 이 이름 붙여 올린 전체 롤백일 때만(전송 실패 문구에 우연히 섞인 글자로 판단하지 않는다)
  const e = error as Parameters<typeof isKnownSqlRollback>[0]
  return isKnownSqlRollback(e) && (e as { message: string }).message.trim() === 'Presentation changed'
}

/** F02 — 결과 모름(전송 실패 · 빈 code · status 0 · 모르는 오류). 서버가 이미 기록했을 수도 있다 */
const OUTCOME_UNKNOWN = { ok: false as const, error: OUTCOME_UNKNOWN_COPY, outcomeUnknown: true as const }

const RECEIPTED_FAILED_COPY = '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.'
const PRESENTATION_CHANGED_COPY = '문항이 그 사이 바뀌었어요. 이 답은 저장되지 않았어요. 글을 다시 열어 바뀐 문항으로 풀어 주세요.'

/** 같은 응답의 receipt.attemptId 가 attempt_id 와 정확히 같을 때만 기록 링크를 단다 */
function withReceipt(result: DcpGradeResult, data: unknown): ArticlePracticeGradeResult {
  if (!result.ok || !result.attemptId) return result
  const r = (data as { receipt?: unknown } | null)?.receipt
  const ok =
    r !== null && typeof r === 'object' && !Array.isArray(r) &&
    Object.keys(r).length === 1 && typeof (r as { attemptId?: unknown }).attemptId === 'string' &&
    (r as { attemptId: string }).attemptId === result.attemptId
  return ok ? { ...result, receipt: { attemptId: result.attemptId } } : result
}

export async function loadArticlePractice(articleId: string): Promise<ArticlePracticeLoad> {
  const client = (await createClient()) as unknown as SupabaseClient
  const deps = depsFor(client)
  // 관문이 본인 글(access.textId)을 찾을 때 쓴 계정 — 복귀 전에 지금 계정이 그 계정인지 비교한다(T0206-F01)
  let gateUserId: string | null = null
  // 관문이 해시로 검증한 본인 글 본문 — 「읽은 글 참고」 에 그대로 쓴다(다시 읽지 않는다 · T-0207)
  let gateText: { id: string; content: string | null } | null = null
  const access = await checkArticlePracticeAccess(articleId, {
    ...deps,
    currentUserId: async () => (gateUserId = await deps.currentUserId()),
    findOwnArticleText: async (userId, marker) => (gateText = await deps.findOwnArticleText(userId, marker)),
  })
  if (!access.ok) return { ok: false, reason: access.reason }
  const c = await candidates(client, access.articleId)
  if (!c.ok) {
    // 관문을 통과한 그 계정의 본인 글로만 돌려보낸다 — 지금 계정이 없거나 다르면 복귀 정보를 만들지 않는다(기존 글 목록)
    const uid = await deps.currentUserId().catch(() => null)
    return uid && uid === gateUserId ? { ...c, returnTextId: access.textId } : c
  }
  // 소유자는 화면의 신원 비교용으로만 싣는다(DOM · URL 에 넣지 않는다)
  // 관문 계정과 다르면 문항 · 본문을 내보내지 않는다 — 다시 로그인해 열게 한다(T-0207 · T0206-F01 과 같은 경계)
  let ownerId: string | null
  try {
    ownerId = await deps.currentUserId()
  } catch {
    // 관문 통과 뒤 계정 확인이 실패하면 「로그인하세요」가 아니라 확인 불가다 — 문항 · 본문은 내보내지 않는다
    return { ok: false, reason: 'lookup_failed' }
  }
  if (!ownerId || ownerId !== gateUserId) return { ok: false, reason: 'signed_out' }
  const verified = gateText as { id: string; content: string | null } | null
  const readingText = verified && verified.id === access.textId && verified.content && verified.content.trim() ? verified.content : null
  return { ...c, textId: access.textId, ownerId, vocab: await articleVocabSource(client, access.articleId), readingText }
}

/**
 * 그 기사의 발행 단어장 — Reader(/text/[id] layout §4.7)와 같은 조회 계약(RLS 서버 client · 발행 · library_article · 기사 id).
 * 구독 기사 단어(vocabularies)는 shared_set_id 만 있고 text_id 가 비어 있어 text: 로 거르면 0 이 된다(source-filter 반례).
 * ⚠️ 조회 실패를 「없음」(text) 으로 바꾸지 않는다 — unknown 으로 돌려 화면이 엉뚱한 범위로 보내지 않게 한다. 연습 자체는 막지 않는다.
 */
async function articleVocabSource(client: SupabaseClient, articleId: string): Promise<ArticleVocabSource> {
  const { data, error } = await client
    .from('shared_word_sets')
    .select('id')
    .eq('is_published', true)
    .eq('category', 'library_article')
    .eq('curation_query->>article_id', articleId)
    .maybeSingle()
  if (error) return { kind: 'unknown' }
  const id = (data as { id?: unknown } | null)?.id
  if (data == null) return { kind: 'text' }
  return typeof id === 'string' && UUID_RE.test(id) ? { kind: 'set', setId: id } : { kind: 'unknown' }
}

/** loader 가 확인한 문맥 — 제출 때 그대로 돌려준다. */
export interface ArticlePracticeContext {
  articleId: string
  textId: string
  ownerId: string
}

export async function submitArticlePractice(
  context: ArticlePracticeContext,
  itemId: string,
  answer: { choice?: unknown },
  /** Core 1 — 학습자가 고른 목표 판. 없거나 undefined 면 기존 4인자 제출 그대로(묶지 않음) */
  goal?: unknown,
  /**
   * F03 — 이 답을 고를 때 화면에 보였던 공개 제시(로드가 준 그대로). 있으면 지금 서버 제시와 같을 때만 그 객체를 영수증 제출에 싣는다.
   * 없으면(이 제시를 모르는 호출) 영수증 없이 기존 제출만 한다 — 새로 읽은 제시로 대신하지 않는다.
   */
  expected?: unknown,
): Promise<ArticlePracticeGradeResult> {
  const choice = readCentralMeaningChoice(answer?.choice)
  if (choice === null) return { ok: false, error: '답을 하나 골라 주세요.' }
  // 목표를 보냈다면 모양이 정확해야 한다 — 틀린 모양을 「목표 없음」 으로 바꿔 보내지 않는다(RPC 0)
  const selected = goal === undefined || goal === null ? null : goal
  if (selected !== null && !isArticleGoalSelection(selected)) return { ok: false, error: GOAL_REJECTION_COPY.invalid, goalRejected: 'invalid' }
  if (!context || typeof context.textId !== 'string' || typeof context.ownerId !== 'string' || !context.ownerId) {
    return { ok: false, error: '이 글의 연습을 지금 열 수 없어요.' }
  }
  const client = (await createClient()) as unknown as SupabaseClient
  const deps = depsFor(client)
  // 연 사람이 지금도 같은 사람인가 — 아니면 RPC 전에 거부(다른 계정의 같은 기사 글로 갈아타지 않는다)
  if ((await deps.currentUserId().catch(() => null)) !== context.ownerId) return { ok: false, error: '로그인 상태가 바뀌었어요. 글을 다시 열어 주세요.' }
  const access = await checkArticlePracticeAccess(context.articleId, deps)
  if (!access.ok) return { ok: false, error: '이 글의 연습을 지금 열 수 없어요.' }
  if (access.textId !== context.textId) return { ok: false, error: '처음 연 글과 다른 글이에요. 글을 다시 열어 주세요.' }
  const { load: c, presented: presentedById } = await fetchCandidates(client, access.articleId)
  const matchedItem = c.ok ? c.items.find((i) => i.id === itemId) : undefined
  if (!matchedItem) return { ok: false, error: '이 문항은 지금 이 글의 연습이 아니에요.' }
  // F03 — 보였던 제시(expected)가 있으면: 공개 모양이고 지금 서버 제시와 같을 때만 그 객체를 보낸다. 다르면 채점 · 기록 없이 다시 열게 한다.
  let presented: ArticlePresentation | null = null
  if (expected !== undefined) {
    const current = publicPresentation(presentedById.get(matchedItem.id))
    if (!isArticlePresentation(expected) || !current || !samePresentation(expected, current)) {
      return { ok: false, error: PRESENTATION_CHANGED_COPY, presentationChanged: true }
    }
    presented = expected
  }
  // 제출은 서버 wrapper(submit_article_practice, 제안 SQL)가 같은 트랜잭션에서 행을 잠그고 현재성을 다시 본 뒤
  // 기존 grade_dcp_item 에 넘긴다 — 앱의 사전 조회만으로는 조회와 채점 사이 판본 변경을 막지 못한다.
  const base = { p_article_id: access.articleId, p_text_id: access.textId, p_item_id: itemId, p_choice: choice }
  if (selected === null && presented === null) {
    // 보였던 제시를 모르는 호출 — 영수증 없이 기존 4인자 그대로(새로 읽은 제시로 영수증을 만들지 않는다)
    const { data, error } = await client.rpc('submit_article_practice', base)
    // 기존 경로도 전송 실패면 이미 저장됐을 수 있다 — 다시 제출하게 하는 일반 실패로 바꾸지 않는다.
    if (error) return isMissingFunction(error) || isKnownSqlRollback(error) ? { ok: false, error: RECEIPTED_FAILED_COPY } : OUTCOME_UNKNOWN
    return withEvidence(readGradeReceipt(data), access.articleId, matchedItem)
  }
  if (selected === null) {
    // Core 2 — 영수증을 함께 남기는 제출(제안 · 미설치일 수 있음). 함수가 **없을 때만**(실행 전 거부 · 쓰기 없음) 기존 4인자 제출로 간다.
    //   그 밖의 오류는 쓰기가 있었을 수도 있으므로 다른 경로로 다시 보내지 않는다.
    const rec = await client.rpc('submit_article_practice_receipted', { ...base, p_presented: presented })
    if (!rec.error) return withReceipt(withEvidence(readGradeReceipt(rec.data), access.articleId, matchedItem), rec.data)
    if (isPresentationChanged(rec.error)) return { ok: false, error: PRESENTATION_CHANGED_COPY, presentationChanged: true }
    // 함수가 있는데 올린 오류 — 한 트랜잭션 전체가 되돌려져 행이 없다. 기존 경로로 다시 보내지 않고, 영어 원문 대신 저장 안 됨을 말한다
    if (!isMissingFunction(rec.error)) {
      // 이름 있는 SQL 거부만 「저장 안 됨」(전체 롤백). 그 밖(전송 실패 · 빈 code · 모르는 오류)은 결과 모름 — 어느 쪽도 다시 보내지 않는다(F02)
      return isKnownSqlRollback(rec.error as Parameters<typeof isKnownSqlRollback>[0]) ? { ok: false, error: RECEIPTED_FAILED_COPY } : OUTCOME_UNKNOWN
    }
    const { data, error } = await client.rpc('submit_article_practice', base)
    if (error) return isMissingFunction(error) || isKnownSqlRollback(error) ? { ok: false, error: RECEIPTED_FAILED_COPY } : OUTCOME_UNKNOWN
    // 기존 경로 — 영수증 없음(기록 링크 · 「기록됨」 을 말하지 않는다)
    return withEvidence(readGradeReceipt(data), access.articleId, matchedItem)
  }
  // 고른 목표가 있을 때만 — 검토된 wrapper 만 부른다. 실패 · 미설치여도 묶지 않은 제출 · 다른 목표로 다시 보내지 않는다(자동 재시도 없음)
  const goalArgs = { ...base, p_goal_id: selected.goalId, p_goal_revision: selected.revision }
  let receipted = presented !== null
  let res = receipted
    ? await client.rpc('submit_article_practice_with_goal_receipted', { ...goalArgs, p_presented: presented })
    : await client.rpc('submit_article_practice_with_goal', goalArgs)
  if (receipted && res.error && isMissingFunction(res.error)) {
    // 영수증 wrapper 만 없다(실행 전 거부 · 쓰기 없음) — 같은 목표 wrapper 로(영수증 없이). 그것도 없으면 아래에서 「설치 전」
    res = await client.rpc('submit_article_practice_with_goal', goalArgs)
    receipted = false
  }
  if (res.error) {
    if (receipted && isPresentationChanged(res.error)) return { ok: false, error: PRESENTATION_CHANGED_COPY, presentationChanged: true }
    // 전체 롤백 — 목표와 무관한 사유도 원문 대신 「저장되지 않았어요 · 다시 고르기」(P3a)
    const goalReason = classifyGoalSubmitError(res.error as Parameters<typeof classifyGoalSubmitError>[0])
    // 이름 있는 SQL 거부(전체 롤백)만 「저장되지 않았어요 · 다시 고르기」(P3a). 전송 실패 · 모르는 오류는 결과 모름 —
    //   목표 거부로 바꾸거나 플레이어를 처음으로 돌리지 않는다(F02)
    const rejected = goalReason ?? (isKnownSqlRollback(res.error as Parameters<typeof isKnownSqlRollback>[0]) ? 'unavailable' : null)
    if (!rejected) return OUTCOME_UNKNOWN
    return { ok: false, error: GOAL_REJECTION_COPY[rejected], goalRejected: rejected }
  }
  const data = res.data
  const graded = withEvidence(readGradeReceipt(data), access.articleId, matchedItem)
  const receipt = receipted ? withReceipt(graded, data) : graded
  if (!receipt.ok) return receipt
  // 같은 응답(같은 시도 영수증)이 보낸 그 목표 · 판을 돌려줄 때만 목표를 말한다
  return { ...receipt, goalBinding: goalEchoMatches(data, selected) ? { state: 'confirmed', goal: { goalId: selected.goalId, revision: selected.revision } } : { state: 'unconfirmed' } }
}

function withEvidence(receipt: DcpGradeResult, articleId: string, item: { id: string; payload: { passage: string } }): DcpGradeResult {
  if (!receipt.ok) return receipt
  const reviewedEvidence = reviewedArticleEvidence(articleId, item.id, item.payload.passage)
  return reviewedEvidence ? { ...receipt, reviewedEvidence } : receipt
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 채점 응답 → 결과. **시도 기록 영수증(attempt UUID)이 없으면 성공으로 올리지 않는다** — 저장 확인 실패. */
function readGradeReceipt(data: unknown): DcpGradeResult {
  const d = (data ?? null) as { correct?: unknown; attempt_id?: unknown; answer_key?: unknown } | null
  if (!d || typeof d.correct !== 'boolean') return { ok: false, error: '채점 결과를 읽지 못했어요.' }
  if (typeof d.attempt_id !== 'string' || !UUID_RE.test(d.attempt_id)) return { ok: false, error: '풀이 기록을 확인하지 못했어요. 다시 시도해 주세요.' }
  return {
    ok: true,
    correct: d.correct,
    attemptId: d.attempt_id,
    answerKey: d.answer_key && typeof d.answer_key === 'object' ? (d.answer_key as Record<string, unknown>) : null,
  }
}
