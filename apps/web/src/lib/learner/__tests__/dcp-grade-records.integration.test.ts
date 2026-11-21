// apps/web/src/lib/learner/__tests__/dcp-grade-records.integration.test.ts
//
// **채점하면 관측이 실제로 한 줄 남는가.** 실 DB 통합 — 환경변수 없으면 skip.
//
// ── 무엇을 막는 회귀인가 (2026-08-22) ────────────────────────────────
// `csat_item_attempts` 는 0행이었다. 원인은 화면이 아니라 **FK 였다**:
// `grade_dcp_item` 이 `question_id` 에 `csat_dcp_items.id` 를 넣는데 그 컬럼의 FK 는
// `quiz_questions` 를 가리켜, 모든 INSERT 가 23503 으로 죽었다. 그 예외는
// `gradeDcpItem` 에서 `{correct:false}` 로 바뀌므로 **정답을 맞혀도 화면은 "아쉬워요"**
// 를 띄웠고 기록은 남지 않았다.
//
// 이 결함은 `20260812113000_restore_csat_item_attempts` 가 원본 DDL(FK 포함)을 그대로
// 복원하며 생겼다. 그때 검증은 `derive_learner_stage` 와 `prescribe_today` 만 봤다 —
// **채점을 한 번도 돌려 보지 않았다.** 42P01 을 고치고 23503 을 남긴 셈이다.
//
// 그래서 이 테스트는 함수 정의를 읽지 않는다. **진짜 학습자 세션으로 실제 채점을 돌리고,
// 행이 생겼는지 센다.** 통과하려면 컬럼·FK·권한·RLS 가 전부 맞아야 한다.
//
// 쓴 행은 지운다 — 남기면 그 계정의 `derive_learner_stage`(정답률로 계단 산출)가 흔들려
// 다른 e2e 스펙의 전제가 조용히 바뀐다.

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { CHOICE_DCP_TYPES, isBankGradedOnlyType } from '../dcp-types'
import { fetchVolumePracticeRows } from '@/lib/textbook/practice-rpc'
import { allowMutatingSharedDbTests } from '@/test/shared-db-test-policy'

const SUPABASE_URL = process.env['NEXT_PUBLIC_SUPABASE_URL']
const ANON_KEY = process.env['NEXT_PUBLIC_SUPABASE_ANON_KEY']
const SERVICE_KEY = process.env['SUPABASE_SERVICE_ROLE_KEY']

// 일반 학습자(role user — 채점 RPC 가 auth.uid() 로 attempt 를 남길 실제 학습자 세션) 자격 — 둘 중 하나.
// 비밀값은 process.env 에서만 읽고 어디에도 출력하지 않는다.
//   ① 기존 검증 계정 runtime-test-0705 + PLAYWRIGHT_RUNTIME_PASSWORD
//   ② AI-Control `bin/qa-withenv.mjs` 가 싣는 QA 학습자(H_EMAIL · H_PASSWORD) — ①의 비밀번호가 env 에 없을 때(2026-11-10 실측: 어느 env 로딩 경로에도 미설정)
//   둘 다 없으면 skip(빈 비밀번호로 400 invalid_credentials 를 맞고 FAIL 하지 않는다).
const LEARNER = process.env.PLAYWRIGHT_RUNTIME_PASSWORD
  ? { email: 'runtime-test-0705@vocaflow.dev', password: process.env.PLAYWRIGHT_RUNTIME_PASSWORD }
  : process.env.H_EMAIL && process.env.H_PASSWORD
    ? { email: process.env.H_EMAIL, password: process.env.H_PASSWORD }
    : null

// 자격 증명만으로는 실행하지 않는다(T-0244) — grade_dcp_item 이 csat_item_attempts 에 행을 쓰고 afterAll 이 지운다.
// 공유 DB 를 쓰는 검사는 승인된 명시적 로컬 실행(RUN_MUTATING_DB_TESTS=1, CI 아님)에서만.
//   skip 이면 client 생성 · 로그인 · RPC 쓰기 · 정리 모두 아래 describe 안(beforeAll/afterAll/it)이라 하나도 돌지 않는다
const skip = !SUPABASE_URL || !ANON_KEY || !SERVICE_KEY || !LEARNER || !allowMutatingSharedDbTests(process.env)

describe.skipIf(skip)('grade_dcp_item 이 관측을 남긴다 (integration)', () => {
  let learner: SupabaseClient
  let admin: SupabaseClient
  let userId: string
  const created: string[] = []

  /**
   * 그 유형의 문항 중 **채점 가능한 원문**의 것 하나. 없으면 null.
   *
   * ⚠️ 전에는 `.limit(1)` 로 맨 앞 문항을 집었다. 그런데 원문에는 법적·안전·내용 반려 같은
   *    차단 사유가 있을 수 있고, 그러면 채점이 정당하게 거부된다 — 그것을 「DB 가 이 유형을
   *    못 채점한다」 로 읽어 2026-09-20 에 4유형이 거짓 실패했다. 판정은 DB 함수에 맡긴다
   *    (`csat_source_is_gradeable` — 밴드만 무시하고 나머지 사유는 그대로 본다).
   */
  async function pickGradeableItem(type: string, limit = 200) {
    const { data } = await admin
      .from('csat_dcp_items')
      .select('id, answer_key, ref_id')
      .eq('kind', 'article')
      .eq('type', type)
      .limit(limit)
    for (const item of data ?? []) {
      const { data: ok, error } = await admin.rpc('csat_source_is_gradeable', {
        p_article_id: item.ref_id as string,
      })
      if (!error && ok === true) return item as { id: string; answer_key: unknown; ref_id: string }
    }
    return null
  }

  beforeAll(async () => {
    admin = createClient(SUPABASE_URL!, SERVICE_KEY!, { auth: { persistSession: false } })
    learner = createClient(SUPABASE_URL!, ANON_KEY!, { auth: { persistSession: false } })
    const { data, error } = await learner.auth.signInWithPassword({
      email: LEARNER!.email,
      password: LEARNER!.password,
    })
    // 로그인 실패는 「권한이 막혔다」가 아니라 전제 실패다 — 원인(코드·문구)만 남기고 이메일·비밀값은 남기지 않는다
    if (error || !data.user) throw new Error(`학습자 로그인 실패(전제): ${error?.message ?? 'no user'}`)
    userId = data.user.id
  })

  afterAll(async () => {
    // 테스트가 만든 행만 지운다(id 지정). 계정의 다른 기록은 건드리지 않는다.
    if (created.length) await admin.from('csat_item_attempts').delete().in('id', created)
    await learner.auth.signOut()
  })

  it('삽입 유형을 채점하면 attempt 가 생기고 dcp_item_id 가 채워진다', async () => {
    const item = await pickGradeableItem('insert')
    expect(item?.id, '채점 가능한 insert 문항이 없다').toBeTruthy()

    const position = (item!.answer_key as { position: number }).position
    const { data, error } = await learner.rpc('grade_dcp_item', {
      p_item_id: item!.id,
      p_answer: { position },
    })
    // ⚠️ 여기서 error 가 나면 화면은 "오답" 으로 보인다 — 조용한 실패의 원점이다.
    expect(error).toBeNull()
    const res = data as { correct: boolean; attempt_id: string }
    expect(res.correct).toBe(true)
    expect(res.attempt_id).toBeTruthy()
    created.push(res.attempt_id)

    const { data: row } = await admin
      .from('csat_item_attempts')
      .select('id, user_id, dcp_item_id, is_correct, item_role')
      .eq('id', res.attempt_id)
      .single()
    expect(row?.user_id).toBe(userId)
    // 컬럼을 잘못 고르면 여기서 잡힌다 — question_id 는 quiz_questions 전용이다.
    expect(row?.dcp_item_id).toBe(item!.id)
    expect(row?.is_correct).toBe(true)
    expect(row?.item_role).toBe('practice')
  })

  it('선택지 9종도 채점된다 — 정답이면 answer_key 를 돌려주지 않는다', async () => {
    const item = await pickGradeableItem('topic')
    expect(item?.id, '채점 가능한 topic 문항이 없다').toBeTruthy()
    const answer = (item!.answer_key as { answer: number }).answer

    const ok = await learner.rpc('grade_dcp_item', { p_item_id: item!.id, p_answer: { choice: answer } })
    expect(ok.error).toBeNull()
    const okRes = ok.data as { correct: boolean; attempt_id: string; answer_key: unknown }
    expect(okRes.correct).toBe(true)
    // 정답일 때 **정답 번호·선택지는 주지 않는다** — 주면 다음 문항의 답까지 유추할 여지를 준다.
    // 다만 해설 계열(explanation_ko · explanation_writer · rationale_ko)은 준다: 맞힌 뒤 읽는 것이
    // 이 화면의 학습이다. 2026-09-20 정정 — 옛 단언은 `null` 을 기대했는데 함수는 그때 이미
    // `jsonb_strip_nulls(해설 3키)` 를 돌려주고 있었다(정의 대조로 확인). 계약을 사실에 맞춘다.
    const okKeys = Object.keys((okRes.answer_key ?? {}) as Record<string, unknown>)
    expect(okKeys.filter((k) => /^(answer|choices)$/.test(k))).toEqual([])
    expect(okKeys.every((k) => /^(explanation_ko|explanation_writer|rationale_ko)$/.test(k))).toBe(true)
    created.push(okRes.attempt_id)

    const wrong = await learner.rpc('grade_dcp_item', {
      p_item_id: item!.id,
      p_answer: { choice: (answer % 5) + 1 },
    })
    expect(wrong.error).toBeNull()
    const wrongRes = wrong.data as { correct: boolean; attempt_id: string; answer_key: { answer: number } }
    expect(wrongRes.correct).toBe(false)
    // 오답일 때는 정답과 해설을 준다 — 이 화면의 오답 노트가 그것으로 그려진다.
    expect(wrongRes.answer_key.answer).toBe(answer)
    created.push(wrongRes.attempt_id)
  })

  it('교재 연습 RPC 는 정답 계열 키를 하나도 내주지 않는다', async () => {
    // 앱과 같은 경로 선택(v6.2 P-F8a) — 권 단위 함수 우선, 승인안 A 적용 전에만 옛 V레벨 함수. 옛 함수 회수 뒤에도 이 시험이 돈다.
    const { data, error } = await fetchVolumePracticeRows(
      {
        volume: (series, step, n) => learner.rpc('textbook_practice_items_for', { p_series: series, p_step: step, p_limit: n }),
        legacy: (vLevel, n) => learner.rpc('textbook_practice_items', { p_v_level: vLevel, p_limit: n }),
      },
      { series: 'reading', step: 3, vLevel: 3 },
      50,
    )
    expect(error).toBeNull()
    const rows = (data ?? []) as { type: string; payload: Record<string, unknown> }[]
    expect(rows.length).toBeGreaterThan(0)

    const leaked = new Set<string>()
    for (const r of rows) {
      for (const k of Object.keys(r.payload ?? {})) {
        if (/answer|correct|key|rationale|solution/i.test(k)) leaked.add(k)
      }
    }
    // 문항 행에는 `answer_key` 가 함께 있다 — RPC 가 그 열을 빼는 것이 이 경로의 유일한 방어다.
    expect([...leaked]).toEqual([])
  })

  it('**재생용으로 표시된 선택지 유형은 전부 실제로 채점된다** — 목록이 두 곳이라 자꾸 갈린다', async () => {
    // ── 왜 이 단언이 있나 (2026-08-22) ────────────────────────────────
    // "코드는 풀 수 있다고 하는데 DB 는 채점 못 한다" 가 **세 번째**다.
    //   · 처음엔 컬럼이 틀려 전 유형이 죽었다(FK 위반, 20260822013136)
    //   · 다음엔 `mood` 를 만들고 `grade_dcp_item` 배열에 더하는 것을 빠뜨렸다(20260822140000)
    // 목록이 `dcp-types.ts` 와 DB 함수 두 곳에 나뉘어 있는 한 또 갈린다.
    //
    // 그래서 **정의를 대조하지 않는다.** 유형마다 문항 하나를 실제로 제출해 본다 —
    // `Unknown type` 이 나오면 그 유형은 화면에서 "정답을 맞혀도 오답" 이 된다.
    const broken: string[] = []
    for (const type of CHOICE_DCP_TYPES) {
      // 은행 채점(bank_grade_item)만 받는 유형(order_choice)은 parseItem 이 버려 일반 연습에 나오지 않는다 — grade_dcp_item 대조 대상이 아니다
      if (isBankGradedOnlyType(type)) continue
      const item = await pickGradeableItem(type)
      // 재고가 없거나 **채점 가능한 원문이 없는** 유형은 건널 수밖에 없다.
      // (원문 차단은 이 테스트가 재는 것이 아니다 — 그것은 grade-band-is-fit 이 잰다.)
      if (!item?.id) continue
      const answer = (item.answer_key as { answer?: number } | null)?.answer ?? 1
      const { data, error } = await learner.rpc('grade_dcp_item', {
        p_item_id: item.id,
        p_answer: { choice: answer },
      })
      if (error) broken.push(`${type}: ${error.message}`)
      else created.push((data as { attempt_id: string }).attempt_id)
    }
    expect(broken, 'DB 가 채점하지 못하는 재생용 유형이 있다 — grade_dcp_item 배열을 넓혀야 한다').toEqual([])
  })

  it('없는 선택지 번호는 거부한다 — 캐스트가 먼저 터지지 않는다', async () => {
    // 원문이 막힌 문항을 집으면 'Source is unavailable' 이 먼저 나서 이 단언이 가려진다.
    const item = await pickGradeableItem('topic')
    expect(item?.id, '채점 가능한 topic 문항이 없다').toBeTruthy()
    const { error } = await learner.rpc('grade_dcp_item', { p_item_id: item!.id, p_answer: { choice: 9 } })
    expect(error).not.toBeNull()
    expect(error!.message).toContain('Bad choice')
  })
})
