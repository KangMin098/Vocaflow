// apps/web/src/lib/learner/__tests__/article-practice-actions.test.ts
// 서버 loader·제출의 경계 — Supabase 클라이언트와 기존 채점은 대역(실제 Auth·DB·RPC 는 NOT_RUN).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const ART = '267ef969-2a3a-4dc9-b6b7-a85246df543f'
const ITEM = 'b69f287f-7d20-4770-8b88-8dfe0050ad0f'
const BODY = 'Lincoln spent summers at a quiet cottage.'
const row = { id: ITEM, type: 'title', paragraph_idx: 0, payload: { passage: 'P', stem_ko: 'S', choices: ['a', 'b', 'c', 'd', 'e'] } }

const state = {
  user: 'user-me' as string | null,
  status: 'active',
  textContent: BODY as string | null,
  articleBody: BODY,
  rpc: { data: [row] as unknown, error: null as null | { code?: string; message: string } },
  profileError: null as null | { message: string },
  submit: { data: { correct: true, attempt_id: '99999999-9999-4999-8999-999999999999', answer_key: null } as unknown, error: null as null | { code?: string; message: string; status?: number } },
  submitCalls: [] as unknown[],
  rpcCalls: [] as string[],
  /** 영수증 wrapper 응답 — 없으면 설치 전(PGRST202) */
  receipted: null as null | { data: unknown; error: unknown },
  textId: 'text-1',
  /** getUser 가 차례로 돌려줄 값(비면 user) — 관문 통과 뒤 계정 확인 실패를 만든다 */
  userSeq: [] as Array<string | null>,
  set: null as unknown,
  setError: null as null | { message: string },
  setQueries: [] as Array<[string, unknown]>,
}

function queryWithError(result: unknown, error: unknown) {
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: error ? null : result, error }) }
  return q
}
// 마커 조회는 order → limit(행 배열) — maybeSingle 과 같은 답을 배열로(article-text-duplicates.test.ts)
function query(result: unknown) {
  const q = {
    select: () => q,
    eq: () => q,
    order: () => q,
    limit: async () => ({ data: result == null ? [] : [result], error: null }),
    maybeSingle: async () => ({ data: result, error: null }),
  }
  return q
}

function setQuery() {
  const q = {
    select: () => q,
    eq: (col: string, v: unknown) => (state.setQueries.push([col, v]), q),
    maybeSingle: async () => ({ data: state.setError ? null : state.set, error: state.setError }),
  }
  return q
}

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => { const u = state.userSeq.length ? state.userSeq.shift()! : state.user; return { data: { user: u ? { id: u } : null } } } },
    from: (t: string) =>
      t === 'user_profiles' ? queryWithError({ status: state.status }, state.profileError)
        : t === 'texts' ? query({ id: state.textId })
          : t === 'shared_word_sets' ? setQuery()
          : query({ content: state.articleBody }),
    rpc: async (fn: string, args: unknown) => {
      state.rpcCalls.push(fn)
      // T-0503 Core 2: 영수증 wrapper 는 아직 설치 전(제안) — 실행 전 거부(PGRST202 · 쓰기 없음) 뒤 기존 4인자로 간다
      if (fn === 'submit_article_practice_receipted') return state.receipted ?? { data: null, error: { code: 'PGRST202', message: 'Could not find the function public.submit_article_practice_receipted' } }
      return fn === 'get_chapter_content' ? { data: state.textContent, error: null }
        : fn === 'submit_article_practice' ? (state.submitCalls.push(args), state.submit)
          : state.rpc
    },
  }),
}))


import { loadArticlePractice, submitArticlePractice } from '../article-practice-actions'

const CTX = { articleId: ART, textId: 'text-1', ownerId: 'user-me' }

beforeEach(() => {
  state.rpcCalls = []
  Object.assign(state, { user: 'user-me', status: 'active', textContent: BODY, articleBody: BODY, rpc: { data: [row], error: null }, profileError: null, submit: { data: { correct: true, attempt_id: '99999999-9999-4999-8999-999999999999', answer_key: null }, error: null }, submitCalls: [], textId: 'text-1', userSeq: [], set: null, setError: null, setQueries: [], receipted: null })
})

describe('reviewed evidence is attached only after a valid Grass grade receipt', () => {
  const articleId = '9c168596-028f-4517-a2f1-e97c942590a9'
  const title = 'ee5a3e66-ee79-489f-b639-5a74c9b97a71'
  const topic = '417b9e52-a732-40ab-ab07-973c14455533'
  const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261028115511_grass_r0_apply_v3.sql'), 'utf8')
  const match = sql.match(/'ee5a3e66-ee79-489f-b639-5a74c9b97a71'::uuid, 'title', '((?:[^']|'')*)'::jsonb/)!
  const payload = JSON.parse(match[1].replaceAll("''", "'")) as typeof row.payload
  const ctx = { ...CTX, articleId }
  const prepare = (itemId = title, passage = payload.passage) => {
    state.textContent = payload.passage
    state.articleBody = payload.passage
    state.rpc = { data: [{ ...row, id: itemId, payload: { ...payload, passage } }], error: null }
  }
  it.each([[title, true], [title, false], [topic, true], [topic, false]] as const)('success correct/incorrect %s/%s has reviewed examples with exactly the original grade RPC count', async (item, correct) => {
    prepare(item)
    state.submit.data = { correct, attempt_id: '99999999-9999-4999-8999-999999999999', answer_key: correct ? null : { answer: 2, rationale_ko: 'controlled receipt' } }
    const result = await submitArticlePractice(ctx, item, { choice: correct ? 2 : 1 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.correct).toBe(correct)
    expect(result.reviewedEvidence).toEqual({ itemId: item, passageSha256: '91334324b439f35af83519e93a7d11231b9113cf3865b84937321d641735c3b1', passage: payload.passage, quotes: [payload.passage.slice(474, 615), payload.passage.slice(1127, 1248)] })
    expect(state.submitCalls).toHaveLength(1)
    expect(state.rpcCalls).toEqual(['get_chapter_content', 'article_practice_items', 'submit_article_practice'])
  })
  it('loader/pre-submit candidates never gain optional reference metadata', async () => {
    prepare()
    state.rpc.data = [{ ...row, id: title, reviewedEvidence: { quotes: ['untrusted'] }, payload: { ...payload, reviewedEvidence: { quotes: ['untrusted'] }, spans: [[0, 10]] } }]
    const result = await loadArticlePractice(articleId)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result).not.toHaveProperty('reviewedEvidence')
    expect(result.items[0]).not.toHaveProperty('reviewedEvidence')
    expect(result.items[0].payload).not.toHaveProperty('reviewedEvidence')
    expect(result.items[0].payload).not.toHaveProperty('spans')
    expect(state.submitCalls).toHaveLength(0)
  })
  it.each([undefined, null, '', 'not-a-uuid'])('malformed attempt %j remains failure without reference data', async attempt => {
    prepare()
    state.submit.data = { correct: true, attempt_id: attempt }
    const result = await submitArticlePractice(ctx, title, { choice: 2 })
    expect(result.ok).toBe(false)
    expect(result).not.toHaveProperty('reviewedEvidence')
    expect(state.submitCalls).toHaveLength(1)
  })
  it('known SQL grade RPC rejection remains the original failure', async () => {
    prepare()
    state.submit.error = { code: 'P0001', message: 'Item not available' }
    expect(await submitArticlePractice(ctx, title, { choice: 2 })).toEqual({ ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
    expect(state.submitCalls).toHaveLength(1)
  })
  it.each([payload.passage + ' ', 'X' + payload.passage.slice(1), payload.passage.replace('Springtime is', 'Springtime  is')])('same item with drifted passage keeps its grade but no optional data', async passage => {
    prepare(title, passage)
    const result = await submitArticlePractice(ctx, title, { choice: 2 })
    expect(result.ok).toBe(true)
    expect(result).not.toHaveProperty('reviewedEvidence')
    expect(state.submitCalls).toHaveLength(1)
  })
  it('other article or current candidate is unaffected even when the passage happens to match', async () => {
    prepare()
    expect(await submitArticlePractice(CTX, title, { choice: 2 })).not.toHaveProperty('reviewedEvidence')
    prepare('00000000-0000-4000-8000-000000000099')
    expect(await submitArticlePractice(ctx, '00000000-0000-4000-8000-000000000099', { choice: 2 })).not.toHaveProperty('reviewedEvidence')
  })
  it('withdrawn candidates and account mismatch stop before grading or annotation', async () => {
    prepare()
    state.rpc.data = []
    expect((await submitArticlePractice(ctx, title, { choice: 2 })).ok).toBe(false)
    state.rpc.data = [row]
    state.user = 'other-account'
    expect((await submitArticlePractice(ctx, title, { choice: 2 })).ok).toBe(false)
    expect(state.submitCalls).toHaveLength(0)
  })
})

describe('loadArticlePractice', () => {
  it('정상 → 그 기사의 현재 후보만 DcpPlayer 문항으로(정답 없음)', async () => {
    const r = await loadArticlePractice(ART)
    expect(r).toEqual({ ok: true, textId: 'text-1', ownerId: 'user-me', vocab: { kind: 'text' }, readingText: BODY, items: [{ id: ITEM, type: 'title', paragraphIdx: 0, payload: { passage: 'P', choices: ['a', 'b', 'c', 'd', 'e'], stemKo: 'S', underline: null, summarySentence: null } }], presentations: { [ITEM]: { passage: 'P', stem_ko: 'S', choices: ['a', 'b', 'c', 'd', 'e'] } } })
  })
  it('함수 미설치(PGRST202)는 not_installed, 다른 오류는 query_failed, 후보 0 은 no_items', async () => {
    state.rpc = { data: null, error: { code: 'PGRST202', message: 'x' } }
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'not_installed', returnTextId: 'text-1' })
    state.rpc = { data: null, error: { code: '500', message: 'x' } }
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'query_failed', returnTextId: 'text-1' })
    state.rpc = { data: [], error: null }
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'no_items', returnTextId: 'text-1' })
  })
  it('판본 불일치·정지 계정·미인증은 RPC 전에 막는다', async () => {
    state.textContent = 'old body'
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'stale_copy' })
    state.textContent = BODY
    state.status = 'suspended'
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'blocked_account' })
    state.status = 'active'
    state.user = null
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'signed_out' })
  })
})

describe('loadArticlePractice 읽던 글 복귀(T-0206)', () => {
  it('관문 통과 뒤 세 후보 실패는 각각 서버가 확인한 본인 글로 — 사유 · 문구 키는 그대로', async () => {
    state.textId = 'text-own-9'
    for (const [rpc, reason] of [
      [{ data: null, error: { code: '42883', message: 'x' } }, 'not_installed'],
      [{ data: null, error: { code: 'XX000', message: 'x' } }, 'query_failed'],
      [{ data: [{ ...row, type: 'main_point' }], error: null }, 'no_items'],
    ] as const) {
      state.rpc = rpc as typeof state.rpc
      expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason, returnTextId: 'text-own-9' })
    }
  })
  it('관문 실패에는 복귀 정보가 없다(기존 글 목록)', async () => {
    state.user = null
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'signed_out' })
    state.user = 'user-me'; state.status = 'blocked'
    expect((await loadArticlePractice(ART)).ok === false && 'returnTextId' in (await loadArticlePractice(ART))).toBe(false)
    state.status = 'active'; state.articleBody = 'changed body'
    const stale = await loadArticlePractice(ART)
    expect(stale.ok).toBe(false)
    expect('returnTextId' in stale).toBe(false)
    state.articleBody = BODY; state.profileError = { message: 'x' }
    const lf = await loadArticlePractice(ART)
    expect(lf).toEqual({ ok: false, reason: 'lookup_failed' })
    state.profileError = null
    expect(await loadArticlePractice('not-a-uuid')).toEqual({ ok: false, reason: 'bad_article' })
  })
  // 관문 계정 → 복귀 전 재확인 계정: A→A 만 복귀, A→null · A→B 는 없음(T0206-F01) — 세 후보 실패 각각
  for (const [rpc, reason] of [
    [{ data: null, error: { code: 'PGRST202', message: 'x' } }, 'not_installed'],
    [{ data: null, error: { code: '500', message: 'x' } }, 'query_failed'],
    [{ data: [], error: null }, 'no_items'],
  ] as const) {
    it(`${reason}: A→A 는 본인 글로, A→null · A→B 는 복귀 없음`, async () => {
      state.rpc = rpc as typeof state.rpc
      state.userSeq = ['user-me', 'user-me']
      expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason, returnTextId: 'text-1' })
      state.userSeq = ['user-me', null]
      expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason })
      state.userSeq = ['user-me', 'user-other']
      expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason })
    })
  }
  it('성공 계약은 그대로(복귀 키 없음)', async () => {
    const r = await loadArticlePractice(ART)
    expect(r.ok).toBe(true)
    expect('returnTextId' in r).toBe(false)
  })
})

describe('loadArticlePractice 읽은 글 참고(T-0207) — loader + 실제 관문(contract) 통합, DB 대역', () => {
  it('A→A: 관문이 해시로 검증한 그 본인 글 본문을 그대로 싣는다(새 조회 없음)', async () => {
    state.userSeq = ['user-me', 'user-me']
    const r = await loadArticlePractice(ART)
    expect(r.ok && r.readingText).toBe(BODY)
    expect(r.ok && r.textId).toBe('text-1')
  })
  it('A→B · A→null: 문항 · 본문 모두 내보내지 않는다(signed_out)', async () => {
    state.userSeq = ['user-me', 'user-other']
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'signed_out' })
    state.userSeq = ['user-me', null]
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'signed_out' })
  })
  it('관문 실패(판본 불일치 · 본문 없음 · 미인증 · 조회 오류)에는 본문이 없다', async () => {
    state.articleBody = 'changed'
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'stale_copy' })
    state.articleBody = BODY; state.textContent = null
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'stale_copy' })
    state.textContent = BODY; state.user = null
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'signed_out' })
    state.user = 'user-me'; state.profileError = { message: 'x' }
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'lookup_failed' })
  })
  it('후보 실패에는 본문을 싣지 않는다(복귀 정보만)', async () => {
    state.rpc = { data: [], error: null }
    const r = await loadArticlePractice(ART)
    expect(r).toEqual({ ok: false, reason: 'no_items', returnTextId: 'text-1' })
  })
  it('공백뿐인 본문은 null(참고 없음) — 해시가 같아도', async () => {
    state.textContent = '   '; state.articleBody = '   '
    const r = await loadArticlePractice(ART)
    expect(r.ok).toBe(true)
    expect(r.ok && r.readingText).toBeNull()
  })
})

describe('submitArticlePractice', () => {
  it('정상: 서버 wrapper 에 기사·본인 글·문항·선택(1기반)을 넘기고 영수증 있는 결과만 성공', async () => {
    const r = await submitArticlePractice(CTX, ITEM, { choice: 3 })
    expect(r).toEqual({ ok: true, correct: true, attemptId: '99999999-9999-4999-8999-999999999999', answerKey: null })
    expect(state.submitCalls).toEqual([{ p_article_id: ART, p_text_id: 'text-1', p_item_id: ITEM, p_choice: 3 }])
  })
  it('시도 영수증(attempt UUID)이 없거나 잘못되면 저장 확인 실패 — 성공으로 올리지 않는다', async () => {
    for (const attempt of [null, '', 'att-1']) {
      state.submit = { data: { correct: true, attempt_id: attempt, answer_key: null }, error: null }
      expect((await submitArticlePractice(CTX, ITEM, { choice: 1 })).ok).toBe(false)
    }
    state.submit = { data: { attempt_id: '99999999-9999-4999-8999-999999999999' }, error: null }
    expect((await submitArticlePractice(CTX, ITEM, { choice: 1 })).ok).toBe(false)
  })
  it('서버 거부(잠금 뒤 재확인 실패 등)는 오답이 아닌 실패', async () => {
    state.submit = { data: null, error: { code: 'P0001', message: 'Stale copy' } }
    expect(await submitArticlePractice(CTX, ITEM, { choice: 1 })).toEqual({ ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
  })
  it('선택 누락·범위 밖·다른 문항·후보 철회·판본 불일치·프로필 조회 오류는 서버 제출 전에 막는다', async () => {
    for (const a of [{}, { choice: 0 }, { choice: 6 }, { choice: '2' }]) expect((await submitArticlePractice(CTX, ITEM, a)).ok).toBe(false)
    expect((await submitArticlePractice(CTX, '11111111-1111-4111-8111-111111111111', { choice: 1 })).ok).toBe(false)
    state.rpc = { data: [], error: null }
    expect((await submitArticlePractice(CTX, ITEM, { choice: 1 })).ok).toBe(false)
    state.rpc = { data: [row], error: null }
    state.textContent = 'old'
    expect((await submitArticlePractice(CTX, ITEM, { choice: 1 })).ok).toBe(false)
    state.textContent = BODY
    state.profileError = { message: 'XX000' }
    expect((await submitArticlePractice(CTX, ITEM, { choice: 1 })).ok).toBe(false)
    expect(state.submitCalls).toEqual([])
  })
})

describe('article reviewed choice adapter — getter와 같은 문항의 단일 서버 제출', () => {
  it.each(['title', 'topic', 'blank', 'content_match'] as const)('%s 후보를 원래 유형으로 읽고 같은 article/item/choice만 채점 wrapper에 보낸다', async (type) => {
    const payload = { ...row.payload, passage: 'Families can ____ food. They share a meal.', stem_ko: `물음 ${type}`, answer: 3, rationale_ko: 'DO_NOT_EXPOSE' }
    state.rpc = { data: [{ ...row, type, payload, answer_key: { answer: 3 } }], error: null }
    const loaded = await loadArticlePractice(ART)
    expect(loaded.ok).toBe(true)
    if (!loaded.ok) return
    expect(loaded.items[0]).toMatchObject({ id: ITEM, type, payload: { passage: payload.passage, stemKo: payload.stem_ko, choices: payload.choices } })
    expect(loaded.items[0]).not.toHaveProperty('answer_key')
    expect(loaded.items[0].payload).not.toHaveProperty('answer')
    expect(loaded.items[0].payload).not.toHaveProperty('rationale_ko')
    expect(state.submitCalls).toHaveLength(0)
    const result = await submitArticlePractice(CTX, loaded.items[0].id, { choice: 3 })
    expect(result).toEqual({ ok: true, correct: true, attemptId: '99999999-9999-4999-8999-999999999999', answerKey: null })
    expect(state.submitCalls).toEqual([{ p_article_id: ART, p_text_id: 'text-1', p_item_id: ITEM, p_choice: 3 }])
    expect(state.rpcCalls).toEqual(['get_chapter_content', 'article_practice_items', 'get_chapter_content', 'article_practice_items', 'submit_article_practice'])
  })
  it.each(['blank', 'content_match'] as const)('%s의 누락 · 문자열 · 범위 밖 선택은 서버 제출 전에 거부한다', async (type) => {
    state.rpc = { data: [{ ...row, type }], error: null }
    for (const choice of [undefined, null, '3', 0, 6, 2.5]) expect((await submitArticlePractice(CTX, ITEM, { choice })).ok).toBe(false)
    expect(state.submitCalls).toHaveLength(0)
  })
  it.each(['blank', 'content_match'] as const)('%s 제출 오류는 오답 결과로 바꾸지 않는다', async (type) => {
    state.rpc = { data: [{ ...row, type }], error: null }
    state.submit.error = { code: 'P0001', message: 'Item not available' }
    expect(await submitArticlePractice(CTX, ITEM, { choice: 3 })).toEqual({ ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
    expect(state.submitCalls).toHaveLength(1)
  })
  it.each(['blank', 'content_match'] as const)('%s도 계정 교체 · 현재 본문 변경 · 후보 철회 때 채점하지 않는다', async (type) => {
    state.rpc = { data: [{ ...row, type }], error: null }
    state.user = 'other-account'
    expect((await submitArticlePractice(CTX, ITEM, { choice: 3 })).ok).toBe(false)
    state.user = CTX.ownerId
    state.textContent = 'old article body'
    expect((await submitArticlePractice(CTX, ITEM, { choice: 3 })).ok).toBe(false)
    state.textContent = BODY
    state.rpc = { data: [], error: null }
    expect((await submitArticlePractice(CTX, ITEM, { choice: 3 })).ok).toBe(false)
    expect(state.submitCalls).toHaveLength(0)
  })
})

describe('프로필 조회 오류 ≠ 프로필 없음', () => {
  it('오류면 lookup_failed, 진짜 없음(null)만 통과', async () => {
    state.profileError = { message: 'XX000' }
    expect(await loadArticlePractice(ART)).toEqual({ ok: false, reason: 'lookup_failed' })
    state.profileError = null
    state.status = null as unknown as string
    expect((await loadArticlePractice(ART)).ok).toBe(true)
  })
})

describe('제출 문맥 고정 — loader 의 계정 · 본인 글', () => {
  it('A 로 연 화면의 답을 B 로 바뀐 뒤 보내면, B 에게 같은 기사 글이 있어도 RPC 전에 거부', async () => {
    state.user = 'user-b'
    state.textId = 'text-b' // B 도 같은 기사를 열어 두었다
    const r = await submitArticlePractice(CTX, ITEM, { choice: 1 })
    expect(r.ok).toBe(false)
    expect(state.submitCalls).toEqual([])
  })
  it('같은 계정이라도 지금 찾은 본인 글이 처음 연 글과 다르면 거부', async () => {
    state.textId = 'text-2'
    expect((await submitArticlePractice(CTX, ITEM, { choice: 1 })).ok).toBe(false)
    expect(state.submitCalls).toEqual([])
  })
  it('문맥이 없거나 비면 거부', async () => {
    for (const bad of [null, { articleId: ART, textId: 'text-1', ownerId: '' }, { articleId: ART, ownerId: 'user-me' }]) {
      expect((await submitArticlePractice(bad as never, ITEM, { choice: 1 })).ok).toBe(false)
    }
    expect(state.submitCalls).toEqual([])
  })
})

describe('loadArticlePractice 단어 출처(vocab) — Reader §4.7 과 같은 조회', () => {
  const SET = '5e7a0000-0000-4000-8000-000000000001'
  it('발행 library_article 세트 → set, 조회 조건은 발행 · 카테고리 · 이 기사 id', async () => {
    state.set = { id: SET }
    const r = await loadArticlePractice(ART)
    expect(r.ok && r.vocab).toEqual({ kind: 'set', setId: SET })
    expect(state.setQueries).toEqual([['is_published', true], ['category', 'library_article'], ['curation_query->>article_id', ART]])
  })
  it('세트 없음 → text(본인 글)', async () => {
    const r = await loadArticlePractice(ART)
    expect(r.ok && r.vocab).toEqual({ kind: 'text' })
  })
  it('조회 오류 → unknown(「없음」 으로 바꾸지 않는다) · 연습 자체는 열린다', async () => {
    state.setError = { message: 'permission denied' }
    const r = await loadArticlePractice(ART)
    expect(r.ok).toBe(true)
    expect(r.ok && r.vocab).toEqual({ kind: 'unknown' })
  })
  it('이상한 행(id 없음 · uuid 아님) → unknown', async () => {
    for (const bad of [{}, { id: 'not-a-uuid' }, { id: 42 }]) {
      state.set = bad
      const r = await loadArticlePractice(ART)
      expect(r.ok && r.vocab).toEqual({ kind: 'unknown' })
    }
  })
  it('loader 가 실패하면 세트를 조회하지 않는다(로그아웃 · 후보 없음)', async () => {
    state.user = null
    expect((await loadArticlePractice(ART)).ok).toBe(false)
    state.user = 'user-me'
    state.rpc = { data: [], error: null }
    expect((await loadArticlePractice(ART)).ok).toBe(false)
    expect(state.setQueries).toEqual([])
  })
})

const REMAINING_REVIEWED_ITEMS = [
  {
    "articleId": "267ef969-2a3a-4dc9-b6b7-a85246df543f",
    "itemId": "b69f287f-7d20-4770-8b88-8dfe0050ad0f",
    "type": "title",
    "payload": {
      "choices": [
        "The House Where Lincoln Went to Think",
        "Five Kilometers by Horse Each Morning",
        "How Washington Escaped the Summer Heat",
        "The Soldiers' Home and Its Wide Grounds",
        "Guarding a President During a Long War"
      ],
      "passage": "About five kilometers from the White House in Washington, D.C., stands an historic building closely linked to one of America’s most famous presidents: Abraham Lincoln. The building, known as President Lincoln's Cottage, is where Lincoln spent about one-fourth of his time while in office. And he made some very important decisions while there. Summertime can get very hot in Washington, D.C. So, President Lincoln used a country house to escape the worst of the heat. Each morning and evening, Lincoln rode between the two houses on horseback, unguarded. The trip took about thirty minutes. The large house he rode to was on the grounds of the Soldiers’ Home. The house stood on much higher ground than the White House, so the wind kept it cooler. It was also quiet -- a place to think. Lincoln spent much of his time there writing.",
      "stem_ko": "다음 글의 제목으로 가장 적절한 것은?",
      "underline": null,
      "choice_language": "en",
      "summary_sentence": null
    },
    "passageSha256": "780700b24cbb375bbf809cedac71ab31126c93afe2ea9f40ed7f2968c3d59b2a",
    "spans": [
      [
        289,
        343
      ],
      [
        748,
        832
      ]
    ]
  },
  {
    "articleId": "267ef969-2a3a-4dc9-b6b7-a85246df543f",
    "itemId": "b72011b0-91e1-46bc-bf35-d2ef20f1aaea",
    "type": "topic",
    "payload": {
      "choices": [
        "the design of American presidential homes",
        "a quiet house where Lincoln did his thinking",
        "how horses were used in the 1860s",
        "the history of the Soldiers' Home grounds",
        "why summers in Washington are so very hot"
      ],
      "passage": "About five kilometers from the White House in Washington, D.C., stands an historic building closely linked to one of America’s most famous presidents: Abraham Lincoln. The building, known as President Lincoln's Cottage, is where Lincoln spent about one-fourth of his time while in office. And he made some very important decisions while there. Summertime can get very hot in Washington, D.C. So, President Lincoln used a country house to escape the worst of the heat. Each morning and evening, Lincoln rode between the two houses on horseback, unguarded. The trip took about thirty minutes. The large house he rode to was on the grounds of the Soldiers’ Home. The house stood on much higher ground than the White House, so the wind kept it cooler. It was also quiet -- a place to think. Lincoln spent much of his time there writing.",
      "stem_ko": "다음 글의 주제로 가장 적절한 것은?",
      "underline": null,
      "choice_language": "en",
      "summary_sentence": null
    },
    "passageSha256": "780700b24cbb375bbf809cedac71ab31126c93afe2ea9f40ed7f2968c3d59b2a",
    "spans": [
      [
        289,
        343
      ],
      [
        748,
        832
      ]
    ]
  },
  {
    "articleId": "9eb7e569-b9de-40ab-b45d-5e4eb1a77626",
    "itemId": "f236272e-e139-4a08-af64-dad4e59b76f5",
    "type": "title",
    "payload": {
      "choices": [
        "How to Finish Every Project on Time",
        "Taking On More Than We Can Handle",
        "Why Busy People Are the Happiest",
        "The Joy of Many Hobbies at Once",
        "A Word From VOA Learning English"
      ],
      "passage": "And now, Words and Their Stories, from VOA Learning English. Today we talk about our busy lives. Many people have family and work responsibilities. We might have religious or community activities. Taking care of our health is also important. And let’s not forget about our personal projects, our interests, and our friendships. With everything on our plate, it is easy to feel overwhelmed, overextended, and overcommitted. However, if we try to do too much, we may spread ourselves too thin. This expression means we have taken on too much. We are pushed to the limit. People who are spread too thin, take on too many jobs, projects, or goals. The heavy load requires more energy or attention than they possess. If we work on many projects simultaneously, or at the same time, it is possible that none will get done well, if they get done at all.",
      "stem_ko": "다음 글의 제목으로 가장 적절한 것은?",
      "underline": null,
      "choice_language": "en",
      "summary_sentence": null
    },
    "passageSha256": "e24ba5a765e25ff6b8ce8dfa727de80be185b22a10364511080c526fe975a2a7",
    "spans": [
      [
        423,
        568
      ],
      [
        712,
        846
      ]
    ]
  }
] as const

describe('remaining reviewed annotations post-grade', () => {
  const prepareRemaining = (item: typeof REMAINING_REVIEWED_ITEMS[number], passage: string = item.payload.passage) => {
    state.textContent = item.payload.passage
    state.articleBody = item.payload.passage
    state.rpc = { data: [{ id: item.itemId, type: item.type, paragraph_idx: 0, payload: { ...item.payload, passage } }], error: null }
  }
  it.each(REMAINING_REVIEWED_ITEMS.flatMap(item => [true, false].map(correct => ({ item, correct }))))('remaining reviewed $item.itemId correct=$correct keeps one grade RPC', async ({ item, correct }) => {
    prepareRemaining(item)
    state.submit.data = { correct, attempt_id: '99999999-9999-4999-8999-999999999999', answer_key: correct ? null : { rationale_ko: 'controlled receipt' } }
    const result = await submitArticlePractice({ ...CTX, articleId: item.articleId }, item.itemId, { choice: 2 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.reviewedEvidence).toEqual({ itemId: item.itemId, passageSha256: item.passageSha256, passage: item.payload.passage, quotes: item.spans.map(([s, e]) => item.payload.passage.slice(s, e)) })
    expect(state.submitCalls).toHaveLength(1)
    expect(state.rpcCalls).toEqual(['get_chapter_content', 'article_practice_items', 'submit_article_practice'])
  })
  it.each(REMAINING_REVIEWED_ITEMS)('remaining reviewed $itemId loader has no early references', async item => {
    prepareRemaining(item)
    const result = await loadArticlePractice(item.articleId)
    expect(result.ok).toBe(true)
    expect(result).not.toHaveProperty('reviewedEvidence')
    if (result.ok) expect(result.items[0]).not.toHaveProperty('reviewedEvidence')
    expect(state.submitCalls).toHaveLength(0)
  })
  it.each(REMAINING_REVIEWED_ITEMS)('remaining reviewed $itemId grade failure or malformed attempt has no optional data', async item => {
    prepareRemaining(item)
    state.submit.data = { correct: true, attempt_id: 'not-a-uuid' }
    expect((await submitArticlePractice({ ...CTX, articleId: item.articleId }, item.itemId, { choice: 2 })).ok).toBe(false)
    state.submit.error = { code: 'P0001', message: 'Item not available' }
    expect(await submitArticlePractice({ ...CTX, articleId: item.articleId }, item.itemId, { choice: 2 })).toEqual({ ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
    expect(state.submitCalls).toHaveLength(2)
  })
  it.each(REMAINING_REVIEWED_ITEMS)('remaining reviewed $itemId revision drift keeps original successful grade', async item => {
    prepareRemaining(item, item.payload.passage + ' ')
    const result = await submitArticlePractice({ ...CTX, articleId: item.articleId }, item.itemId, { choice: 2 })
    expect(result.ok).toBe(true)
    expect(result).not.toHaveProperty('reviewedEvidence')
    expect(state.submitCalls).toHaveLength(1)
  })
})

// DishUp public-input.exact.json SHA 05541f45…cc15da: one article, two distinct item passages.
const DISHUP_REVIEWED_ITEMS = [
  {
    "articleId": "62fd54db-ce5d-479a-b897-f0732c0da664",
    "itemId": "6c9cc335-bbdc-4bd4-b1d4-465ce41ae6b7",
    "type": "blank",
    "payload": {
      "choices": [
        "we serve on a very special plate",
        "we eat only on holidays",
        "we are known for making well",
        "we learned from our parents",
        "we cook for the first time"
      ],
      "passage": "And now, Words and Their Stories, from VOA Learning English. Food is a popular subject with many people around the world. It is fun to talk about our favorite dishes. It is even more fun to share a favorite dish with others. Today we talk about the word “dish.” A dish can be the object on which you serve food. But, a dish can also mean a specially prepared food. Do you have a signature dish? Our signature is how we sign our names. So, a signature dish is a dish ____. In a way, it identifies us. My signature dish is sweet potato rosemary dinner rolls. I am often asked to make them, especially for holiday parties.",
      "stem_ko": "다음 빈칸에 들어갈 말로 가장 알맞은 것은?",
      "underline": null,
      "choice_language": "en",
      "summary_sentence": null
    },
    "passageSha256": "99e4ccc6a796aff23b3f43612ff23e8874fa3a695d2b2df2ee5f1bdea1ace03a",
    "spans": [
      [
        395,
        434
      ],
      [
        557,
        619
      ]
    ]
  },
  {
    "articleId": "62fd54db-ce5d-479a-b897-f0732c0da664",
    "itemId": "f48c06f0-fa00-4a1c-bd95-256836c0f2d7",
    "type": "content_match",
    "payload": {
      "choices": [
        "dish 는 음식을 담아 내는 그릇을 가리킬 수 있다",
        "dish 는 조리된 음식도 뜻한다",
        "signature 는 본래 이름을 쓰는 방식을 가리킨다",
        "대표 요리는 어떤 면에서 그 사람을 드러낸다",
        "글쓴이의 대표 요리는 고구마 로즈메리 수프다"
      ],
      "passage": "And now, Words and Their Stories, from VOA Learning English. Food is a popular subject with many people around the world. It is fun to talk about our favorite dishes. It is even more fun to share a favorite dish with others. Today we talk about the word “dish.” A dish can be the object on which you serve food. But, a dish can also mean a specially prepared food. Do you have a signature dish? Our signature is how we sign our names. So, a signature dish is a dish we are known for making well. In a way, it identifies us. My signature dish is sweet potato rosemary dinner rolls.",
      "stem_ko": "글의 내용과 일치하지 않는 것은?",
      "underline": null,
      "choice_language": "ko",
      "summary_sentence": null
    },
    "passageSha256": "559abaea8877e4358ef8d461caadf809d60b472c52ad3e2c08c80c3e3a8388eb",
    "spans": [
      [
        435,
        495
      ],
      [
        524,
        580
      ]
    ]
  }
] as const

describe('DishUp reviewed annotations post-grade', () => {
  const prepareDishUp = (item: typeof DISHUP_REVIEWED_ITEMS[number], passage: string = item.payload.passage) => {
    state.textContent = item.payload.passage
    state.articleBody = item.payload.passage
    state.rpc = { data: [{ id: item.itemId, type: item.type, paragraph_idx: 0, payload: { ...item.payload, passage } }], error: null }
  }
  it.each(DISHUP_REVIEWED_ITEMS.flatMap(item => [true, false].map(correct => ({ item, correct }))))('DishUp $item.itemId correct=$correct attaches support after one grade RPC', async ({ item, correct }) => {
    prepareDishUp(item)
    state.submit.data = { correct, attempt_id: '99999999-9999-4999-8999-999999999999', answer_key: correct ? null : { rationale_ko: 'controlled receipt' } }
    const result = await submitArticlePractice({ ...CTX, articleId: item.articleId }, item.itemId, { choice: 2 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.reviewedEvidence).toEqual({ itemId: item.itemId, passageSha256: item.passageSha256, passage: item.payload.passage, quotes: item.spans.map(([s, e]) => item.payload.passage.slice(s, e)) })
    expect(state.submitCalls).toHaveLength(1)
    expect(state.rpcCalls).toEqual(['get_chapter_content', 'article_practice_items', 'submit_article_practice'])
  })
  it.each(DISHUP_REVIEWED_ITEMS)('DishUp $itemId loader exposes no support before submit', async item => {
    prepareDishUp(item)
    const result = await loadArticlePractice(item.articleId)
    expect(result.ok).toBe(true)
    expect(result).not.toHaveProperty('reviewedEvidence')
    if (result.ok) expect(result.items[0]).not.toHaveProperty('reviewedEvidence')
    expect(state.submitCalls).toHaveLength(0)
  })
  it.each(DISHUP_REVIEWED_ITEMS)('DishUp $itemId failed, malformed or partial receipt has no support', async item => {
    const ctx = { ...CTX, articleId: item.articleId }
    prepareDishUp(item)
    for (const data of [{ correct: true, attempt_id: 'not-a-uuid' }, { correct: true }, { attempt_id: '99999999-9999-4999-8999-999999999999' }, null]) {
      state.submit.data = data
      const result = await submitArticlePractice(ctx, item.itemId, { choice: 2 })
      expect(result.ok).toBe(false)
      expect(result).not.toHaveProperty('reviewedEvidence')
    }
    state.submit.error = { code: 'P0001', message: 'Item not available' }
    expect(await submitArticlePractice(ctx, item.itemId, { choice: 2 })).toEqual({ ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
  })
  it('crossed DishUp passage keeps the grade but attaches nothing', async () => {
    const [blank, contentMatch] = DISHUP_REVIEWED_ITEMS
    prepareDishUp(blank, contentMatch.payload.passage)
    state.textContent = contentMatch.payload.passage
    state.articleBody = contentMatch.payload.passage
    const result = await submitArticlePractice({ ...CTX, articleId: blank.articleId }, blank.itemId, { choice: 2 })
    expect(result.ok).toBe(true)
    expect(result).not.toHaveProperty('reviewedEvidence')
  })
  it.each(DISHUP_REVIEWED_ITEMS)('DishUp $itemId whitespace drift or wrong article keeps grade without support', async item => {
    prepareDishUp(item, item.payload.passage + ' ')
    const drifted = await submitArticlePractice({ ...CTX, articleId: item.articleId }, item.itemId, { choice: 2 })
    expect(drifted.ok).toBe(true)
    expect(drifted).not.toHaveProperty('reviewedEvidence')
    prepareDishUp(item)
    expect(await submitArticlePractice(CTX, item.itemId, { choice: 2 })).not.toHaveProperty('reviewedEvidence')
  })
})

describe('T-0503 Core 2 — 영수증 wrapper 확인은 「없는 함수」 일 때만 기존 경로로', () => {
  it.each([
    ['raise', { code: 'P0001', message: 'Item not available' }],
  ])('영수증 wrapper 가 있는데 이름 있는 SQL 거부(%s) → 기존 4인자로 다시 보내지 않고 저장 안 됨', async (_why, error) => {
    state.receipted = { data: null, error }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, row.payload)
    expect(r).toEqual({ ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
    expect(state.submitCalls).toHaveLength(0)
    expect(state.rpcCalls).toEqual(['get_chapter_content', 'article_practice_items', 'submit_article_practice_receipted'])
  })
  it.each([
    ['fetch 실패(빈 code · status 0)', { code: '', message: 'TypeError: fetch failed', status: 0 }],
    ['timeout', { code: '57014', message: 'canceling statement due to statement timeout' }],
  ])('F02 영수증 wrapper 응답을 모름(%s) → 기존 4인자로 다시 보내지 않고 결과 모름', async (_why, error) => {
    state.receipted = { data: null, error }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, row.payload)
    expect(r).toEqual({ ok: false, error: '제출한 답이 저장됐는지 확인하지 못했어요. 같은 답을 바로 다시 보내면 두 번 기록될 수 있어요.', outcomeUnknown: true })
    expect(state.submitCalls).toHaveLength(0)
    expect(state.rpcCalls).toEqual(['get_chapter_content', 'article_practice_items', 'submit_article_practice_receipted'])
  })
})

describe.each([
  ['직접 기존 제출', undefined],
  ['영수증 함수 미설치 후 기존 제출', row.payload],
] as const)('%s — 저장 여부가 불명확하면 재제출을 유도하지 않는다', (_route, presented) => {
  it.each([
    { code: '', message: 'TypeError: fetch failed', status: 0 },
    { code: '57014', message: 'canceling statement due to statement timeout' },
    { code: 'XX000', message: 'unclassified backend error' },
  ])('$message 응답은 결과 미확인으로 반환하고 제출을 반복하지 않는다', async error => {
    state.submit.error = error
    const result = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, presented)
    expect(result).toEqual({ ok: false, error: '제출한 답이 저장됐는지 확인하지 못했어요. 같은 답을 바로 다시 보내면 두 번 기록될 수 있어요.', outcomeUnknown: true })
    expect(state.submitCalls).toHaveLength(1)
    expect(state.rpcCalls).toEqual([
      'get_chapter_content', 'article_practice_items',
      ...(presented ? ['submit_article_practice_receipted'] : []),
      'submit_article_practice',
    ])
    expect(result).not.toHaveProperty('reviewedEvidence')
    expect(result).not.toHaveProperty('receipt')
  })

  it.each([
    { code: 'P0001', message: 'Item not available' },
    { code: 'PGRST202', message: 'Could not find the function public.submit_article_practice' },
  ])('실행 전 거부/확인된 SQL 롤백 $code 는 일반 실패로 유지한다', async error => {
    state.submit.error = error
    expect(await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, presented)).toEqual({ ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
    expect(state.submitCalls).toHaveLength(1)
  })
})
