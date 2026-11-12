// apps/web/src/lib/csat/authored/__tests__/authored-supply-gate.pglite.test.ts
// 목적: 저작 문항(authored_item)의 **최종 공급 게이트**를 실제 배포 SQL 로 실행해 음성 · 양성 사례를 확인한다.
//   지금까지는 TS 규칙만 검증됐고 SQL 은 실행되지 않았다 — 여기서는 배포 마이그레이션 본문을 그대로 PGlite 에 적용한다.
// R0 VG-L3-C1-02 잔여 (2) — R0 팀 리드 인계(명시): AI 공장 활성 경로의 저작 문항 최종 공급 게이트 PGlite 음성/양성 시험.
// SQL 출처(최신 정의 · _pending 파일 아님):
//   · 20261017200000_factory_i1_db1_supply_foundation.sql — VF-SEGMENT C · B · S 를 헤더 sha256 으로 확인한 뒤 실행
//     (fq_role_ok · content_release_approve · workspace_delivery_record ④ 'delivery: required axes not pass' 경로).
//   · 20261021175340_learning_outcomes_ai_factory_activation_approved_20261022.sql — EXACT STAGE authored_supply · authored_ai_review 를
//     헤더 sha256 으로 확인한 뒤 실행(authored_item_register · content_human_decision_ok · content_ai_decision_ok · authored_ai_qualify).
//   · 같은 파일의 factory_dcp_admission 단계는 workspace_delivery_record 를 한 번 더 감싸지만 dcp_item 자격일 때만 동작하고
//     authored_item 은 그대로 넘긴다 — D3 · library_articles 전제가 커서 여기서는 설치하지 않는다(통과 래퍼).
// TS 공급 후보: csat/authored/server.ts authoredStock(SUPERSEDED_AUTHORED_REFS 제외) · knowledge/authored/authored-items.ts.
// 격리: PGlite(프로세스 안 WASM Postgres) 전용 — 개발 · 운영 DB 에 닿지 않는다. 슈퍼유저 단일 연결이라 RLS · 진짜 동시성은 다루지 않는다.
// 기존 시험(authored-supply.pglite · authored-flow.pglite · ai-review.pglite)의 사례는 반복하지 않는다.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import type { SupabaseClient } from '@supabase/supabase-js'
import { beforeAll, describe, expect, it } from 'vitest'

import { AXES, STUB, as, errorOf } from '../../map/v62/__tests__/supply-sql-harness'
import type { WorkspaceDemand } from '../../map/v62/demand'
import { canonicalDemand } from '../../map/v62/persist-contract'
import type { V4View } from '../../map/v4/compose'
import {
  R5_AUTHORED_SET, R5_TEACH1_V43, SUPERSEDED_AUTHORED_REFS, authoredRef, isSupersededAuthoredRef, registrationArgs, type AuthoredItem, type AuthoredSet,
} from '@/lib/knowledge/authored/authored-items'
import { requestAuthoredSupply } from '../server'
import { FakeClient } from './pglite-supabase'

const MIG = path.resolve(__dirname, '../../../../../../../supabase/migrations')
const V62 = path.resolve(__dirname, '../../map/v62/__tests__')
const read = (f: string) => fs.readFileSync(path.join(MIG, f), 'utf8')
const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')
const DB1 = read('20261017200000_factory_i1_db1_supply_foundation.sql')
const ACT = read('20261021175340_learning_outcomes_ai_factory_activation_approved_20261022.sql')

/** 배포 파일 안 세그먼트 — 헤더 sha256 과 바이트가 같을 때만 돌려준다(다른 본문을 실행하지 않는다) */
function segment(n: string): string {
  const open = src(DB1, `-- >>> VF-SEGMENT ${n} `)
  const body = DB1.slice(open.next, DB1.indexOf(`-- <<< VF-SEGMENT ${n}`, open.next))
  const want = /sha256=([0-9a-f]{64})/.exec(open.header)![1]
  if (sha(body) !== want) throw new Error(`segment ${n} sha mismatch`)
  return body
}
function stage(n: string): string {
  const open = src(ACT, `-- BEGIN EXACT STAGE ${n} `)
  // 단계 사이 구분 개행 하나를 뺀 바이트가 원본 단계 파일 바이트다
  const body = ACT.slice(open.next, ACT.indexOf(`-- END EXACT STAGE ${n}`, open.next)).replace(/\n$/, '')
  if (sha(body) !== open.header.trim().split(' ').pop()) throw new Error(`stage ${n} sha mismatch`)
  return body
}
function src(s: string, marker: string) {
  const i = s.indexOf(marker)
  if (i < 0) throw new Error(`marker not found: ${marker}`)
  const next = s.indexOf('\n', i) + 1
  return { header: s.slice(i, next), next }
}

const G2_COLUMNS = `alter table public.learning_task_attempts add column if not exists activity text,
  add column if not exists help_level text, add column if not exists content_hash text, add column if not exists received_at timestamptz default now(),
  add column if not exists client_mutation_id uuid;
  alter table public.learning_sessions add column if not exists stage text;`

const ADMIN = '00000000-0000-4000-8000-0000000003a1'
const NEG = '00000000-0000-4000-8000-0000000003b1'     // 거절 사례 전용 학습자(거절은 납품 행을 남기지 않는다)
const POS1 = '00000000-0000-4000-8000-0000000003b2'
const POS2 = '00000000-0000-4000-8000-0000000003b3'
const POS3 = '00000000-0000-4000-8000-0000000003b4'
const OLD = '00000000-0000-4000-8000-0000000003b5'     // v4.2 teach-1 직접 SQL 공급(DB 대체 표가 거절함을 보인다)
const TS = '00000000-0000-4000-8000-0000000003b6'      // server.ts 공급 요청(authoredStock)
const USERS = [ADMIN, NEG, POS1, POS2, POS3, OLD, TS]
const TASK = 'r.central_meaning'
const S = R5_AUTHORED_SET
const itemOf = (set: AuthoredSet, id: string) => [set, set.items.find((i) => i.id === id)!] as const
const G_NODEC = itemOf(S, 'r5-cm-guided-1')     // 결정 없음
const G_HUMAN = itemOf(S, 'r5-cm-guided-2')     // 사람 권리 결정 · D 축 · 대체 자격
const I_HUMAN = itemOf(S, 'r5-cm-ind-1')        // 사람 권리 + Gold · E 축 · 승인 · 철회
const I_AI = itemOf(S, 'r5-cm-ind-3')           // AI 두 모델 결정 경로(authored_ai_qualify)
const T_OLD = itemOf(S, 'r5-cm-teach-1')        // v4.2 — v4.3 이 대체
const T_NEW = itemOf(R5_TEACH1_V43, 'r5-cm-teach-1-v43')

let db: PGlite
const ws: Record<string, string> = {}
let n = 0
const key = () => `00000000-0000-4000-9000-${String(++n).padStart(12, '0')}`
const q1 = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows[0]!

async function register(set: AuthoredSet, item: AuthoredItem) {
  const a = registrationArgs(set, item)
  await as(db, ADMIN)
  await db.query(`select public.authored_item_register($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10::jsonb)`,
    [a.p_ref, a.p_task, a.p_task_key, a.p_role_class, a.p_intended_role, a.p_group, JSON.stringify(a.p_body), JSON.stringify(a.p_gold), a.p_annotation_ref, JSON.stringify(a.p_provenance)])
  return a.p_ref
}
const revGh = (ref: string) => q1<{ rev: string; gh: string }>(`select public.supply_artifact_revision('authored_item',$1) rev, public.authored_item_gold_hash($1) gh`, [ref])
/** 사람 경로 자격(content_qualification_record — I2 확장 18인자) */
async function qualify(set: AuthoredSet, item: AuthoredItem, axes = AXES(), supersedes: string | null = null) {
  const ref = authoredRef(item.id)
  const { rev, gh } = await revGh(ref)
  await as(db, ADMIN)
  return (await q1<{ id: string }>(`select public.content_qualification_record('FQ1.1','authored_item',$1,$2,$3,$4,$5::jsonb,'self',$2,null,'gold',$6,$7,$6,'{}','{ev}','gate test',$8) id`,
    [ref, rev, set.taskId, item.role, JSON.stringify(axes), gh, registrationArgs(set, item).p_annotation_ref, supersedes])).id
}
async function decideRights(ref: string) {
  const { rev } = await revGh(ref)
  await as(db, ADMIN)
  await db.query(`select public.content_human_decision_record('rights','authored_item',$1,$2,$2,'self_authored_original','{store,display,transmit,assess}','docs/r0/gate#rights','human-reviewed')`, [ref, rev])
}
async function decideGold(ref: string) {
  const { rev, gh } = await revGh(ref)
  await as(db, ADMIN)
  await db.query(`select public.content_human_decision_record('gold','authored_item',$1,$2,$3,'human_gold_review','{assess}','docs/r0/gate#gold','human-reviewed')`, [ref, rev, gh])
}
async function approve(q: string, scope: 'public' | 'assessment') {
  await as(db, ADMIN)
  return (await q1<{ id: string }>(`select public.content_release_approve($1, $2) id`, [q, scope])).id
}
async function revoke(approval: string) {
  await as(db, ADMIN)
  await db.query(`select public.content_release_revoke($1, 'r0 gate test')`, [approval])
}
async function lineFor(uid: string, role: string): Promise<string> {
  const d = {
    key: 'k', template: 'ws.central-meaning', workspaceId: ws[uid], goalVersion: null, planVersion: 1, definitionVersion: `v6.2-gate-${++n}`,
    asOf: '2026-11-12T00:00:00Z', core: TASK, support: [], purpose: { need: null, evidence: 'x', independentItems: null, unknowns: [] },
    lines: [{ role, task: TASK, quantity: { n: 5 }, csatTypes: ['R-TOPIC'], taskKeys: [], requires: [], reason: 'need' }],
  } as unknown as WorkspaceDemand
  await as(db, uid)
  const dem = (await q1<{ id: string }>(`select public.workspace_demand_record($1) id`, [canonicalDemand(uid, d)])).id
  return (await q1<{ id: string }>(`select id from public.workspace_content_demand_line where demand_id = $1`, [dem])).id
}
/** 학습자 세션으로 최종 공급 함수 호출 — 거절이면 메시지, 성공이면 null(납품 id 는 delivered 로) */
async function deliver(uid: string, role: string, q: string, approval: string) {
  const line = await lineFor(uid, role)
  await as(db, uid)
  return db.query<{ id: string }>(`select public.workspace_delivery_record($1, null, $2, $3, $4) id`, [line, q, approval, key()])
}
const refused = (uid: string, role: string, q: string, approval: string) => errorOf(deliver(uid, role, q, approval))
const deliveries = async (uid: string, ref: string) =>
  (await q1<{ n: number }>(`select count(*)::int n from public.workspace_content_delivery where user_id = $1 and artifact_ref = $2`, [uid, ref])).n
const decisionState = async (q: string) => { await as(db, ADMIN); return (await q1<{ s: string }>(`select public.authored_supply_decision_state($1) s`, [q])).s }

beforeAll(async () => {
  db = new PGlite()
  await db.exec(STUB)
  await db.exec(fs.readFileSync(path.join(V62, 'supply-i1-stub.sql'), 'utf8'))
  await db.exec(G2_COLUMNS)
  await db.exec(`alter table public.learning_sessions add constraint ls_cs unique (user_id, client_session_id)`)
  for (const s of ['C', 'B', 'S']) await db.exec(segment(s))
  await db.exec(read('20261018120000_workspace_supply_c_annotation_binding.sql'))
  await db.exec(read('20261018120100_r5_delivery_g2_binding.sql'))
  await db.exec(stage('authored_supply'))
  await db.exec(stage('authored_ai_review'))
  await db.exec(read('20261112140000_authored_supersession_guard.sql'))   // DB 이중 방어(대체 ref 공급 거절)
  await db.exec(`insert into auth.users values ${USERS.map((u) => `('${u}')`).join(', ')}; insert into public.admins values ('${ADMIN}', 'admin');`)
  for (const uid of USERS.slice(1)) {
    ws[uid] = (await q1<{ id: string }>(`insert into public.learner_workspace (user_id) values ($1) returning id`, [uid])).id
    await db.query(`insert into public.learner_workspace_plan (workspace_id, user_id, plan_version) values ($1, $2, 1)`, [ws[uid], uid])
  }
  // v4.2 teach-1 을 v4.3 보다 **먼저** 등록 · 자격 · 승인한다 — 재고는 created_at 오름차순이라 TS 제외가 없으면 옛 판본이 먼저 뽑힌다
  for (const [set, item] of [G_NODEC, G_HUMAN, I_HUMAN, I_AI, T_OLD, T_NEW]) await register(set, item)
}, 120000)

describe('설치 — 배포 마이그레이션 본문 그대로', () => {
  it('최신 정의가 설치됐다(래퍼 체인: AI 결정 → 저작 사람 결정 → I2 → I1)', async () => {
    const r = await db.query<{ p: string }>(`select proname p from pg_proc where pronamespace = 'public'::regnamespace and proname in
      ('workspace_delivery_record','workspace_delivery_record_pre_ai_review','workspace_delivery_record_i2','workspace_delivery_record_i1',
       'supply_human_decisions_ok','supply_human_decisions_ok_human','content_ai_decision_ok','authored_ai_qualify','fq_role_ok','content_release_approve') order by 1`)
    expect(r.rows.map((x) => x.p)).toEqual(['authored_ai_qualify', 'content_ai_decision_ok', 'content_release_approve', 'fq_role_ok', 'supply_human_decisions_ok',
      'supply_human_decisions_ok_human', 'workspace_delivery_record', 'workspace_delivery_record_i1', 'workspace_delivery_record_i2', 'workspace_delivery_record_pre_ai_review'])
  })
})

describe('음성 — 최종 공급 거절', () => {
  it('사람 · AI 결정이 모두 없으면: 결정 상태 none · AI 자격 거절 · 자격+공개 승인이 있어도 공급 거절', async () => {
    const [set, item] = G_NODEC
    const ref = authoredRef(item.id)
    const q = await qualify(set, item)
    const pub = await approve(q, 'public')
    expect(await decisionState(q)).toBe('none')
    await as(db, ADMIN)
    expect(await errorOf(db.query(`select public.authored_ai_qualify($1,$2,$3::jsonb,$4,'{ev}')`,
      [ref, item.role, JSON.stringify(AXES({ E: 'not_applicable' })), registrationArgs(set, item).p_annotation_ref]))).toMatch('ai qualify: no current AI decision')
    expect(await refused(NEG, item.role, q, pub)).toMatch('delivery: human rights/gold decision missing or revoked')
    expect(await deliveries(NEG, ref)).toBe(0)
  })

  it('안내 연습의 D 축 미통과: 승인 거절(fq_role_ok) · 다른 자격의 승인으로 우회해도 공급 ④ 에서 거절', async () => {
    const [set, item] = G_HUMAN
    await decideRights(authoredRef(item.id))
    const bad = await qualify(set, item, AXES({ D: 'fail' }))
    expect(await errorOf(approve(bad, 'public'))).toMatch('qualification: required axes not pass')
    const good = await qualify(set, item)
    const pub = await approve(good, 'public')
    expect(await refused(NEG, item.role, bad, pub)).toMatch('delivery: required axes not pass')
  })

  it('평가 역할의 E 축 미통과: 공개 · 평가 승인 모두 거절 · 우회 승인으로도 공급 ④ 에서 거절', async () => {
    const [set, item] = I_HUMAN
    const ref = authoredRef(item.id)
    await decideRights(ref)
    await decideGold(ref)
    const bad = await qualify(set, item, AXES({ E: 'unknown' }))
    expect(await errorOf(approve(bad, 'public'))).toMatch('qualification: required axes not pass')
    expect(await errorOf(approve(bad, 'assessment'))).toMatch('qualification: required axes not pass')
    const good = await qualify(set, item)
    const asm = await approve(good, 'assessment')
    expect(await refused(NEG, item.role, bad, asm)).toMatch('delivery: required axes not pass')
  })

  it('출시 승인 없음 · 평가 역할에 공개 승인만 · 평가 승인 철회 · 공개 승인 철회 = 공급 거절', async () => {
    const [set, item] = I_HUMAN
    const q = await qualify(set, item)
    expect(await refused(NEG, item.role, q, key())).toMatch('delivery: approval missing')
    const pub = await approve(q, 'public')
    expect(await refused(NEG, item.role, q, pub)).toMatch('delivery: assessment approval required')
    const asm = await approve(q, 'assessment')
    await revoke(asm)
    expect(await refused(NEG, item.role, q, asm)).toMatch('delivery: approval revoked')

    const q2 = await qualify(set, item)
    const pub2 = await approve(q2, 'public')
    const asm2 = await approve(q2, 'assessment')
    await revoke(pub2)
    expect(await refused(NEG, item.role, q2, asm2)).toMatch('delivery: public approval required')
    expect(await deliveries(NEG, authoredRef(item.id))).toBe(0)
  })

  it('대체된 자격: 새 승인 거절 · 대체 전에 받은 승인으로도 공급 거절', async () => {
    const [set, item] = G_HUMAN
    const old = await qualify(set, item)
    const pub = await approve(old, 'public')
    await qualify(set, item, AXES(), old)
    expect(await errorOf(approve(old, 'assessment'))).toMatch('qualification: superseded')
    expect(await refused(NEG, item.role, old, pub)).toMatch('delivery: qualification superseded')
    expect(await deliveries(NEG, authoredRef(item.id))).toBe(0)
  })

  it('대체된 ref(v4.2 teach-1 → v4.3): SUPERSEDED_AUTHORED_REFS 등록 · authoredStock 후보에서 빠진다(먼저 승인돼 있어도)', async () => {
    const oldRef = authoredRef(T_OLD[1].id)
    const newRef = authoredRef(T_NEW[1].id)
    expect(SUPERSEDED_AUTHORED_REFS[oldRef]).toBe(newRef)
    expect(isSupersededAuthoredRef(oldRef)).toBe(true)
    expect(isSupersededAuthoredRef(newRef)).toBe(false)
    // 둘 다 사람 권리 결정 + 자격 + 공개 승인 — 옛 판본을 먼저(재고 정렬상 앞)
    const ids: Record<string, string> = {}
    for (const [set, item] of [T_OLD, T_NEW]) {
      await decideRights(authoredRef(item.id))
      const q = await qualify(set, item)
      await approve(q, 'public')
      ids[authoredRef(item.id)] = q
    }
    expect(await decisionState(ids[oldRef])).toBe('human')
    const admin = new FakeClient(db, ADMIN) as unknown as SupabaseClient
    const view = {
      taskPlans: [{ task: TASK, stage: 'repair', need: 'GAP', quantity: { planned: null, done: 0 } }],
      asIs: { asOf: '2026-11-12T00:00:00.000Z', tasks: { [TASK]: { status: 'verified_need', check: { independentItems: 2 } } } }, toBe: null,
    } as unknown as V4View
    const r = await requestAuthoredSupply(admin, new FakeClient(db, TS) as unknown as SupabaseClient, TS,
      { view, task: TASK, template: 'ws.central-meaning', workspaceId: ws[TS], planVersion: 1, goalVersion: null })
    expect(r.status).toBe('ok')
    if (r.status !== 'ok') return
    const me = r.lines.find((l) => l.role === 'model_explanation')!
    expect(me.delivered).toEqual([newRef])
    expect(me.rejected.map((x) => x.ref)).not.toContain(oldRef)   // 후보조차 아니다(DB 에 보내지 않음)
    expect(await deliveries(TS, oldRef)).toBe(0)
  })
})

describe('양성 — 결정 + 자격 + 승인 → 공급', () => {
  it('안내 연습: 사람 권리 결정 + 자격(D pass) + 공개 승인 → 공급 · 지금 유효', async () => {
    const [set, item] = G_HUMAN
    const q = await qualify(set, item)
    const pub = await approve(q, 'public')
    const r = await deliver(POS1, item.role, q, pub)
    const id = r.rows[0]!.id
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    await as(db, ADMIN)
    expect((await q1<{ v: boolean }>(`select public.supply_delivery_valid($1) v`, [id])).v).toBe(true)
  })

  it('혼자 확인(평가 역할): 사람 권리 + Gold + 자격(E pass) + 공개 · 평가 승인 → 평가 승인으로 공급', async () => {
    const [set, item] = I_HUMAN
    const q = await qualify(set, item)
    await approve(q, 'public')
    const asm = await approve(q, 'assessment')
    expect(await decisionState(q)).toBe('human')
    const id = (await deliver(POS2, item.role, q, asm)).rows[0]!.id
    expect((await q1<{ approval_id: string; role: string }>(`select approval_id, role from public.workspace_content_delivery where id = $1`, [id])))
      .toEqual({ approval_id: asm, role: 'independent_check' })
  })

  it('AI 공장 경로: 두 모델 AI 결정 → authored_ai_qualify(축 규칙) → 공개 · 평가 승인 → 공급 · 사람 결정 0', async () => {
    const [set, item] = I_AI
    const ref = authoredRef(item.id)
    const aref = registrationArgs(set, item).p_annotation_ref
    const h = await q1<{ b: string; g: string; i: string }>(`select encode(sha256(convert_to(public.js_canonical_json(a.body),'UTF8')),'hex') b,
      encode(sha256(convert_to(public.js_canonical_json(a.gold),'UTF8')),'hex') g,
      encode(sha256(convert_to(public.js_canonical_json(jsonb_build_object('id',$2::text,'role',a.intended_role,'passageGroup',a.passage_group,'body',a.body,'gold',a.gold)),'UTF8')),'hex') i
      from public.authored_item a where a.ref = $1`, [ref, item.id])
    const hex = (c: string) => c.repeat(64)
    const review = (agent: string, session: string) => ({
      agent, session_id: session, request_id: `req-${agent}`, prompt_sha256: hex('a'), response_sha256: hex(agent === 'claude' ? 'b' : 'c'),
      source_file_sha256: hex('d'), verdict: 'accept', items: [{ id: item.id, verdict: 'accept', choice_0based: (item.gold as { answer: number }).answer, gold_issues: [] }],
    })
    const receipt = {
      schema: 'vocaflow.ai-authored-review-receipt/1', judgment: 'accepted_candidate_content_and_gold', rights_basis: 'first_party_original_declaration_only',
      rights_grant: false, human_review_claimed: false, source_file_sha256: hex('d'), set: set.set, scope: [item.id], not_reviewed: [],
      items: [{ id: item.id, role: item.role, body_canonical_sha256: h.b, gold_canonical_sha256: h.g, item_canonical_sha256: h.i }],
      reviews: [review('claude', '11111111-1111-4111-8111-111111111111'), review('codex', '22222222-2222-4222-8222-222222222222')],
    }
    const aiq = (axes: Record<string, unknown>) => { return as(db, ADMIN).then(() => db.query<{ id: string }>(`select public.authored_ai_qualify($1,$2,$3::jsonb,$4,'{ev}') id`, [ref, item.role, JSON.stringify(axes), aref])) }
    expect(await errorOf(aiq(AXES({ D: 'not_applicable' })))).toMatch('ai qualify: no current AI decision')
    await as(db, ADMIN)
    await db.query(`select public.content_ai_decision_record($1, $2::jsonb)`, [ref, JSON.stringify(receipt)])
    // 축 규칙: 평가 역할의 D pass 거절 · E 미통과 자격은 만들어지지만 승인 거절
    expect(await errorOf(aiq(AXES()))).toMatch('ai qualify: D pass outside guided practice')
    const weak = (await aiq(AXES({ D: 'not_applicable', E: 'fail' }))).rows[0]!.id
    expect(await errorOf(approve(weak, 'assessment'))).toMatch('qualification: required axes not pass')
    expect(await refused(NEG, item.role, weak, key())).toMatch('delivery: required axes not pass')
    // 같은 판본의 대체되지 않은 자격이 있으면 축과 무관하게 그 id 를 돌려준다(재실행 안전) → E pass 로 다시 불러도 weak
    const again = (await aiq(AXES({ D: 'not_applicable' }))).rows[0]!.id
    expect(again).toBe(weak)
    // 그래서 E pass 자격은 weak 를 대체해야 만들어진다(사람 자격 경로 · AI 결정 유지)
    const { rev, gh } = await revGh(ref)
    await as(db, ADMIN)
    const q = (await q1<{ id: string }>(`select public.content_qualification_record('FQ1.1','authored_item',$1,$2,$3,$4,$5::jsonb,'first_party',$2,null,'ai-two-model',$6,$7,$6,'{}','{ev}','AI 두 모델 검토',$8) id`,
      [ref, rev, set.taskId, item.role, JSON.stringify(AXES({ D: 'not_applicable' })), gh, aref, weak])).id
    expect(await decisionState(q)).toBe('ai')
    await approve(q, 'public')
    const asm = await approve(q, 'assessment')
    const id = (await deliver(POS3, item.role, q, asm)).rows[0]!.id
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    expect((await q1<{ n: number }>(`select count(*)::int n from public.content_human_decision where artifact_ref = $1`, [ref])).n).toBe(0)
  })

  it('DB 이중 방어: 대체된 v4.2 ref 는 승인된 옛 판본을 직접 호출해도 SQL 공급 함수가 거절 · 대체 정본 행이 TS 표와 같다', async () => {
    const rows = (await db.query<{ ref: string; by: string }>(`select ref, superseded_by by from public.authored_item_supersession order by ref`)).rows
    expect(Object.fromEntries(rows.map((r) => [r.ref, r.by]))).toEqual(SUPERSEDED_AUTHORED_REFS)
    const q = (await q1<{ id: string }>(`select id from public.content_qualification where artifact_ref = $1`, [authoredRef(T_OLD[1].id)])).id
    const pub = (await q1<{ id: string }>(`select id from public.content_release_approval where qualification_id = $1 and scope = 'public'`, [q])).id
    expect(await refused(OLD, T_OLD[1].role, q, pub)).toMatch('delivery: authored ref superseded')
    expect(await deliveries(OLD, authoredRef(T_OLD[1].id))).toBe(0)
  })

  it('양성 대조: 대체한 v4.3 ref 는 같은 경로로 공급된다', async () => {
    const q = (await q1<{ id: string }>(`select id from public.content_qualification where artifact_ref = $1`, [authoredRef(T_NEW[1].id)])).id
    const pub = (await q1<{ id: string }>(`select id from public.content_release_approval where qualification_id = $1 and scope = 'public'`, [q])).id
    expect((await deliver(OLD, T_NEW[1].role, q, pub)).rows[0]!.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(await deliveries(OLD, authoredRef(T_NEW[1].id))).toBe(1)
  })
})
