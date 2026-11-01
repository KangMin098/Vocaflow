// apps/web/src/lib/learner/__tests__/r0-single-mc-g2-sql.pglite.test.ts
//
// T-0370 R0 단일 객관식 — 실제 G2 마이그레이션 15개(무수정)를 격리 PGlite 에 적용하고, 실제 17인자
//   learning_attempt_submit 을 R0 연습 쓰기와 같은 인자 모양(practice-writer g2Writer atomic common)으로 부른다.
//
// ⚠️ 모형 경계(사실 그대로):
//   · 부트스트랩은 합성이다 — auth.users(id) · auth.uid() · anon/authenticated/service_role · funnel_events 이름 붙은 CHECK.
//     Supabase 의 기본 권한(default privileges)을 흉내 내 표 · 시퀀스 권한을 마이그레이션 **전에** 준다(뒤의 revoke 는 그대로 걸린다).
//     service_role 의 BYPASSRLS 도 흉내다. 운영 권한 · ACL 이 이렇다는 증거가 아니다.
//   · 단일 연결 PGlite — 다중 연결 동시성 · 권고 잠금 경합 · PostgREST · 실제 Auth/RLS · 운영 부작용은 증명하지 않는다.
//   · SQL 은 영속만 한다 — content_hash 의 의미 검증(현재 자료와 맞는가)은 서버(0367/0368) 몫이고 여기서 주장하지 않는다.
//   · F7: 합성(synthetic) 시도의 비소유 칸 UPDATE 는 실제 SQL 이 허용한다 — 전부 추가 전용이라고 주장하지 않는다.
//   · FSRS · 프로필 의존 없음. 학습 효과 주장 없음.
import { PGlite } from '@electric-sql/pglite'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const MIGRATIONS = path.resolve(process.cwd(), '../../supabase/migrations')
const G2 = [
  '20260919120000_methodology_intelligence',
  '20260928120000_knowledge_registry',
  '20260928130000_knowledge_evidence_invariants',
  '20260928140000_knowledge_evidence_concurrency',
  '20260928150000_knowledge_regrade_locks_items',
  '20261001120000_knowledge_evidence_version',
  '20261001130000_knowledge_evidence_observed',
  '20261008120000_knowledge_vnext',
  '20261008140000_knowledge_review_cascade_guard',
  '20261008150000_knowledge_statement_review_fix',
  '20261008160000_learning_sessions_integrated',
  '20261008170000_knowledge_trial_evidence_guard',
  '20261008180000_learning_help_timing',
  '20261008190000_learning_records_append_only',
  '20261009100000_learning_cross_session_help',
]

const BOOTSTRAP = `
create role anon; create role authenticated; create role service_role bypassrls;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
create table public.funnel_events (id bigserial primary key, event text not null, constraint funnel_events_event_check check (event is not null));
`

const USER = '33333333-3333-4333-8333-333333333333'
const MUT = '44444444-4444-4444-8444-444444444444'
const REVEAL = '55555555-5555-4555-8555-555555555555'
const SESSION = '66666666-6666-4666-8666-666666666666'
const AT = '2026-11-01T09:00:00.000Z'
const HASH = 'a'.repeat(64)
const ITEM = 'r0.single-mc:mat-synthetic-1'
const TASK = 'r0.single-mc.v1'

interface Submit {
  mutation: string
  reveal: string
  session: string
  itemRef: string
  contentHash: string
  choice: number
  isCorrect: boolean
}
const BASE: Submit = { mutation: MUT, reveal: REVEAL, session: SESSION, itemRef: ITEM, contentHash: HASH, choice: 2, isCorrect: true }

/** practice-writer responseOf 와 같은 모양 — answer · extra · activity · help_level · client ids */
function responseOf(s: Submit) {
  return {
    choice: s.choice,
    r0_mc: { schema: 'r0.single-mc.receipt/1', material_id: 'mat-synthetic-1', revisions: { material: 'rev-1' }, qualification_revision: 'q-1' },
    activity: 'practice',
    help_level: 'independent',
    client_mutation_id: s.mutation,
    client_session_id: s.session,
  }
}

let db: PGlite
const loaded: Array<{ name: string; sha256: string }> = []

async function q<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query<T>(sql, params)).rows
}

/** 실제 17인자 learning_attempt_submit — service_role 로(SECURITY INVOKER) */
async function submit(s: Submit): Promise<{ session_id: string; attempt_id: number; outcome: string }> {
  await db.exec('set role service_role')
  try {
    const r = await q<{ session_id: string; attempt_id: number; outcome: string }>(
      `select * from public.learning_attempt_submit(
        p_user => $1::uuid, p_mutation => $2::uuid, p_reveal_mutation => $3::uuid, p_client_session_id => $4::uuid,
        p_activity => $5::text, p_phase => $6::text, p_item_ref => $7::text, p_help_level => $8::text,
        p_answered_at => $9::timestamptz, p_synthetic => $10::boolean, p_task_key => $11::text, p_application_id => $12::uuid,
        p_content_hash => $13::text, p_response => $14::jsonb, p_is_correct => $15::boolean, p_sec => $16::integer, p_trial_id => $17::uuid)`,
      [USER, s.mutation, s.reveal, s.session, 'practice', 'practice', s.itemRef, 'independent', AT, true, TASK, null,
        s.contentHash, JSON.stringify(responseOf(s)), s.isCorrect, null, null],
    )
    return r[0]!
  } finally {
    await db.exec('reset role')
  }
}

const counts = async () => (await q<{ s: number; a: number; m: number }>(
  `select (select count(*)::int from public.learning_sessions) s,
          (select count(*)::int from public.learning_task_attempts) a,
          (select count(*)::int from public.learning_mutations) m`,
))[0]!

const storedAttempt = async () => (await q<Record<string, unknown>>(
  `select user_id, item_ref, task_key, content_hash, phase, activity, help_level, synthetic, is_correct, application_id, trial_id,
          answered_at, response, session_id, id from public.learning_task_attempts where user_id = $1 and client_mutation_id = $2`,
  [USER, MUT],
))[0]

beforeAll(async () => {
  db = new PGlite()
  await db.exec(BOOTSTRAP)
  for (const name of G2) {
    const sql = fs.readFileSync(path.join(MIGRATIONS, `${name}.sql`))
    loaded.push({ name, sha256: createHash('sha256').update(sql).digest('hex') })
    await db.exec(sql.toString('utf8'))
  }
  await db.exec(`insert into auth.users (id) values ('${USER}')`)
}, 120_000)

afterAll(async () => {
  await db?.close()
})

describe.sequential('R0 단일 객관식 — 실제 G2 SQL(격리 PGlite · 합성)', () => {
  it('실제 마이그레이션 15개를 무수정으로 적용했다(해시 기록)', () => {
    expect(loaded.map((l) => l.name)).toEqual(G2)
    for (const l of loaded) expect(l.sha256).toMatch(/^[0-9a-f]{64}$/)
    console.log(`G2_LOADED ${JSON.stringify(loaded)}`)
  })

  let first: { session_id: string; attempt_id: number; outcome: string }
  let original: Record<string, unknown> | undefined

  it('① 첫 제출: 세션 1 · 시도 1 · 변경 2(reveal + attempt), 저장 칸 일치', async () => {
    first = await submit(BASE)
    expect(first.outcome).toBe('inserted')
    expect(await counts()).toEqual({ s: 1, a: 1, m: 2 })
    const kinds = await q<{ kind: string; client_mutation_id: string }>('select kind, client_mutation_id from public.learning_mutations order by kind')
    expect(kinds).toEqual([{ kind: 'attempt', client_mutation_id: MUT }, { kind: 'session', client_mutation_id: REVEAL }])
    original = await storedAttempt()
    expect(original).toMatchObject({
      user_id: USER, item_ref: ITEM, task_key: TASK, content_hash: HASH, phase: 'practice', activity: 'practice',
      help_level: 'independent', synthetic: true, is_correct: true, application_id: null, trial_id: null, session_id: first.session_id,
    })
    expect((original!.response as Record<string, unknown>).choice).toBe(2)
    expect(new Date(original!.answered_at as string).toISOString()).toBe(AT)
    const [sess] = await q<Record<string, unknown>>('select user_id, client_session_id, stage, help_level, synthetic, item_ref, task_key from public.learning_sessions')
    expect(sess).toEqual({ user_id: USER, client_session_id: SESSION, stage: 'revealed', help_level: 'independent', synthetic: true, item_ref: ITEM, task_key: TASK })
  })

  it('② 같은 id · 시각 · 내용 재전송: 원래 id 반환(duplicate), 행 수 불변', async () => {
    const r = await submit(BASE)
    expect(r).toEqual({ session_id: first.session_id, attempt_id: first.attempt_id, outcome: 'duplicate' })
    expect(await counts()).toEqual({ s: 1, a: 1, m: 2 })
    expect(await storedAttempt()).toEqual(original)
  })

  it('③ 같은 id 에 다른 선택: conflict, 원본을 덮지 않는다', async () => {
    const r = await submit({ ...BASE, choice: 3, isCorrect: false })
    expect(r.outcome).toBe('conflict')
    expect(r.attempt_id).toBe(first.attempt_id)
    expect(await counts()).toEqual({ s: 1, a: 1, m: 2 })
    expect(await storedAttempt()).toEqual(original)
  })

  it('④ 같은 id 에 다른 content_hash: conflict, 원본을 덮지 않는다(의미 검증은 SQL 이 아니라 서버 몫)', async () => {
    const r = await submit({ ...BASE, contentHash: 'b'.repeat(64) })
    expect(r.outcome).toBe('conflict')
    expect(await counts()).toEqual({ s: 1, a: 1, m: 2 })
    expect(await storedAttempt()).toEqual(original)
  })

  it('⑤ 새 제출 id + 기존 세션과 어긋난 메타데이터(item_ref): 예외, 새 예약 · 세션 변경이 모두 되돌려진다', async () => {
    const before = await q<Record<string, unknown>>('select * from public.learning_sessions')
    await expect(submit({
      ...BASE,
      mutation: '77777777-7777-4777-8777-777777777777',
      reveal: '88888888-8888-4888-8888-888888888888',
      itemRef: 'r0.single-mc:mat-synthetic-OTHER',
    })).rejects.toThrow(/contradicts session/)
    expect(await counts()).toEqual({ s: 1, a: 1, m: 2 })
    const leaked = await q<{ n: number }>(
      `select count(*)::int n from public.learning_mutations where client_mutation_id in ('77777777-7777-4777-8777-777777777777', '88888888-8888-4888-8888-888888888888')`,
    )
    expect(leaked[0]!.n).toBe(0)
    expect(await q<Record<string, unknown>>('select * from public.learning_sessions')).toEqual(before)
    expect(await storedAttempt()).toEqual(original)
  })

  it('⑥ F7 실제 트리거: 원장 UPDATE · 시도/세션 소유자 변경은 거부, 합성 시도의 비소유 칸 UPDATE 는 실제로 허용', async () => {
    const OTHER = '99999999-9999-4999-8999-999999999999'
    await db.exec(`insert into auth.users (id) values ('${OTHER}')`)
    // 슈퍼유저로 — 권한(revoke)이 아니라 트리거 자체를 본다
    await expect(db.exec(`update public.learning_mutations set payload = '{}'::jsonb where client_mutation_id = '${MUT}'`)).rejects.toThrow(/추가 전용/)
    await expect(db.exec(`update public.learning_task_attempts set user_id = '${OTHER}' where client_mutation_id = '${MUT}'`)).rejects.toThrow(/user_id/)
    await expect(db.exec(`update public.learning_sessions set user_id = '${OTHER}' where client_session_id = '${SESSION}'`)).rejects.toThrow(/user_id/)
    expect(await storedAttempt()).toEqual(original)
    // service_role 은 원장 UPDATE 권한 자체가 회수돼 있다(마이그레이션의 revoke — 모형 기본 권한 위에서)
    const [p] = await q<{ a: boolean }>(`select has_table_privilege('service_role', 'public.learning_mutations', 'update') a`)
    expect(p!.a).toBe(false)
    // 합성 시도: 소유자 외 칸 UPDATE 는 실제 SQL 이 막지 않는다 — 전부 추가 전용이 아니다(F7 경계 그대로 기록)
    await db.exec(`update public.learning_task_attempts set is_correct = false where client_mutation_id = '${MUT}'`)
    const after = await storedAttempt()
    expect(after!.is_correct).toBe(false)
    expect(after!.user_id).toBe(USER)
  })
})
