// apps/web/src/lib/admin/j07-human-decision.ts
//
// J07 사람 결정(rights 8 + gold 6 = 14건) 기록 — 관리자 화면 /admin/csat/j07-human-decision 과
// POST /api/admin/csat/j07-human-decision 이 함께 쓴다. CLI scripts/csat/j07/c-bundle.mjs 의 `--stage human` 과
// **같은 인자**(lib/csat/authored/j07-c-bundle.ts 의 stageCalls('human'))를 쓰고, 같은 규칙으로 이미 기록된 결정을 건너뛴다.
//
// 인증: 관리자 본인의 쿠키 세션 클라이언트만(service_role 금지). p_attest 'human-reviewed' 는 사람 본인 계정에서만 —
// 개발 검수/AI 계정 거부 규칙(서버에서 확인 가능한 것만):
//   ① env J07_HUMAN_DENY_UIDS(쉼표 구분 uid) 에 세션 uid 가 있으면 거부
//   ② env J07_HUMAN_DENY_EMAILS(쉼표 구분 이메일, 대소문자 무시) 에 세션 이메일이 있으면 거부
//   ③ 이메일이 DEV_ACCOUNT_EMAIL(j07-c-bundle · CLI 와 같은 패턴 — vfc-story-* · 예약 도메인)에 맞으면 거부
//   ④ 세션 이메일이 없으면 거부(판정 불가를 통과로 두지 않는다)
// CLI 는 AI-Control 의 VFC_STORY_DEV_* 파일을 읽지만 서버는 그 파일을 읽지 않는다 — ①② 에 그 uid·이메일을 넣어 둔다.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { NextResponse, type NextRequest } from 'next/server'

import type { AdminUser } from '@/lib/auth/require-admin-api'
import {
  DEV_ACCOUNT_EMAIL, J07_FILE_SHA256, J07_SET_REVISION, scopeItems, stageCalls, type Call, type ScopeItem,
} from '@/lib/csat/authored/j07-c-bundle'
import type { AuthoredSet } from '@/lib/knowledge/authored/authored-items'

export const J07_PACK_PATH = 'src/lib/knowledge/authored/r5-central-meaning.v1.json'
const NIL = '00000000-0000-0000-0000-000000000000'

export type PackResult = { ok: true; items: ScopeItem[]; fileSha: string } | { ok: false; reason: string }

/** 팩 파일 bytes 의 SHA 를 사람 결정 결속값과 대조한 뒤 범위 8문항을 만든다. */
export function loadJ07Pack(readBytes: () => Buffer = () => readFileSync(join(process.cwd(), J07_PACK_PATH))): PackResult {
  let bytes: Buffer
  try { bytes = readBytes() } catch { return { ok: false, reason: 'pack_unavailable' } }
  const fileSha = createHash('sha256').update(bytes).digest('hex')
  if (fileSha !== J07_FILE_SHA256) return { ok: false, reason: 'pack_sha_mismatch' }
  try {
    const set = JSON.parse(bytes.toString('utf8')) as AuthoredSet
    if (set.set !== J07_SET_REVISION) return { ok: false, reason: 'set_revision_mismatch' }
    return { ok: true, items: scopeItems(set), fileSha }
  } catch {
    return { ok: false, reason: 'pack_invalid' }
  }
}

const list = (v: string | undefined) => (v ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)

/** 개발 검수/AI 계정이면 거부 사유, 사람 계정이면 null. */
export function deniedHumanAccount(user: { id: string; email: string | null }, env: Record<string, string | undefined> = process.env): string | null {
  if (list(env.J07_HUMAN_DENY_UIDS).includes(user.id.toLowerCase())) return 'deny_listed_uid'
  const email = user.email?.trim().toLowerCase()
  if (!email) return 'email_unknown'
  if (list(env.J07_HUMAN_DENY_EMAILS).includes(email)) return 'deny_listed_email'
  if (DEV_ACCOUNT_EMAIL.test(email)) return 'dev_account_email'
  return null
}

/** 세션 클라이언트 중 여기서 쓰는 부분만(테스트 목). */
export interface J07Db {
  from(table: string): any // eslint-disable-line @typescript-eslint/no-explicit-any
  rpc(fn: 'content_human_decision_record', args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>
}

export interface J07Status {
  calls: Array<Call & { recorded: boolean; decisionId: string | null }>
  registered: string[]
}

/** CLI 와 같은 판정: 등록 여부 · (kind, ref, revision, subject) 가 같고 철회되지 않은 결정이 있으면 기록됨. */
export async function readJ07Status(db: J07Db, items: ScopeItem[]): Promise<J07Status> {
  const refs = items.map((s) => s.ref)
  const sel = async (q: PromiseLike<{ data: unknown; error: { message: string } | null }>) => {
    const r = await q
    if (r.error) throw new Error(`조회 실패: ${r.error.message}`)
    return (r.data ?? []) as Array<Record<string, string>>
  }
  const registered = (await sel(db.from('authored_item').select('ref').in('ref', refs))).map((r) => r.ref)
  const decRows = await sel(db.from('content_human_decision')
    .select('id, kind, artifact_ref, artifact_revision, subject_hash').eq('artifact_kind', 'authored_item').in('artifact_ref', refs))
  const revoked = new Set((await sel(db.from('content_human_decision_revocation').select('decision_id')
    .in('decision_id', decRows.map((d) => d.id).concat([NIL])))).map((r) => r.decision_id))
  const calls = stageCalls('human', items).map((c) => {
    const s = items.find((x) => x.ref === c.ref)!
    const kind = c.key.startsWith('gold:') ? 'gold' : 'rights'
    const subject = kind === 'gold' ? s.goldHash : s.revision
    const hit = decRows.find((d) => d.artifact_ref === s.ref && d.artifact_revision === s.revision && d.kind === kind
      && d.subject_hash === subject && !revoked.has(d.id))
    return { ...c, recorded: Boolean(hit), decisionId: hit?.id ?? null }
  })
  return { calls, registered }
}

export interface J07PostDeps {
  guard: () => Promise<AdminUser | NextResponse>
  session: () => Promise<J07Db>
  pack?: () => PackResult
  env?: Record<string, string | undefined>
}

const json = (x: unknown, status = 200) => NextResponse.json(x, { status, headers: { 'cache-control': 'no-store' } })

/** 본문은 정확히 `{ confirm: true }` — 「내가 직접 검토·결정했다」 확인. 그 밖 키는 400. */
export function createJ07HumanDecisionPost(deps: J07PostDeps) {
  return async function POST(req: NextRequest) {
    const admin = await deps.guard()
    if (admin instanceof NextResponse) return admin
    if (req.headers.get('origin') !== req.nextUrl.origin) return json({ error: '요청 출처를 확인할 수 없습니다.' }, 403)
    if (!req.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'JSON 요청이 필요합니다.' }, 415)
    const raw = await req.text()
    if (Buffer.byteLength(raw, 'utf8') > 256) return json({ error: '요청 본문이 너무 큽니다.' }, 413)
    let body: unknown
    try { body = JSON.parse(raw) } catch { return json({ error: 'JSON 형식이 아닙니다.' }, 400) }
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== 1
        || (body as Record<string, unknown>).confirm !== true) {
      return json({ error: 'confirm_required', message: '「내가 직접 검토·결정했다」 확인이 필요합니다.' }, 400)
    }
    const denied = deniedHumanAccount({ id: admin.id, email: admin.email }, deps.env ?? process.env)
    if (denied) return json({ error: 'not_human_account', reason: denied, message: '개발 검수·AI 계정으로는 사람 결정을 기록할 수 없습니다.' }, 403)

    const pack = (deps.pack ?? loadJ07Pack)()
    if (!pack.ok) return json({ error: pack.reason }, 409)

    const db = await deps.session()
    let status: J07Status
    try { status = await readJ07Status(db, pack.items) } catch { return json({ error: 'status_unavailable' }, 503) }
    const missing = pack.items.filter((s) => !status.registered.includes(s.ref)).map((s) => s.ref)
    if (missing.length) return json({ error: 'not_registered', refs: missing }, 409)

    const results: Array<{ key: string; status: 'skipped' | 'recorded' | 'failed'; id?: string | null; error?: string }> = []
    let failed = false
    for (const c of status.calls) {
      if (c.recorded) { results.push({ key: c.key, status: 'skipped', id: c.decisionId }); continue }
      if (failed) { results.push({ key: c.key, status: 'failed', error: 'not_attempted' }); continue }
      // RPC 이름은 리터럴(rpc-call-sites 권한 감사가 수집한다)
      const r = await db.rpc('content_human_decision_record', c.args)
      if (r.error) { failed = true; results.push({ key: c.key, status: 'failed', error: r.error.message }); continue }
      results.push({ key: c.key, status: 'recorded', id: typeof r.data === 'string' ? r.data : null })
    }
    const count = (s: string) => results.filter((x) => x.status === s).length
    return json({
      status: failed ? 'partial' : 'ok',
      recorded: count('recorded'), skipped: count('skipped'), failed: count('failed'), results,
    }, failed ? 502 : 200)
  }
}
