// apps/web/src/lib/admin/audit.ts
// 관리자 열람 기록(지시함 ⑦-4) — 학습자 개인 기록·동의 기록을 열 때 audit_logs 에 한 줄 남긴다.
//
// RPC `log_audit` 는 호출자 세션의 auth.uid() 를 actor 로 적는다 — 그래서 서비스 키 클라이언트가 아니라
// **관리자 본인 세션 클라이언트**로 불러야 한다(auditView 가 그렇게 한다). 기록 실패는 화면을 깨지 않는다
// (catch → console.warn). 상세(detail)에는 이메일·검색어 원문을 넣지 않는다.

/** action 규칙 — DB 쪽 CHECK 와 같다(^[a-z][a-z0-9_.]{1,63}$). */
export const AUDIT_ACTION_RE = /^[a-z][a-z0-9_.]{1,63}$/

export type AuditViewAction =
  | 'view.user_list'
  | 'view.consents'
  | 'view.guardians'
  | 'view.user_record'

export type AuditDetail = Record<string, string | number | boolean | null>

/** rpc 만 쓰는 최소 클라이언트 모양 — 테스트에서 모의 객체를 넘긴다. */
export interface AuditRpcClient {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ error: { message: string } | null }>
}

/** 한 줄 기록. 실패하면 false — 던지지 않는다. */
export async function logAudit(
  client: AuditRpcClient,
  action: string,
  detail: AuditDetail = {},
  target: { userId?: string | null; table?: string | null } = {},
): Promise<boolean> {
  if (!AUDIT_ACTION_RE.test(action)) {
    console.warn(`[audit] action 형식이 올바르지 않아 기록하지 않았습니다: ${action}`)
    return false
  }
  try {
    const { error } = await client.rpc('log_audit', {
      p_action: action,
      p_target_user: target.userId ?? null,
      p_target_table: target.table ?? null,
      p_detail: detail,
    })
    if (error) {
      console.warn(`[audit] ${action} 기록 실패: ${error.message}`)
      return false
    }
    return true
  } catch (e) {
    console.warn(`[audit] ${action} 기록 실패: ${e instanceof Error ? e.message : String(e)}`)
    return false
  }
}

/** RSC 에서 부르는 열람 기록 — 관리자 세션 클라이언트를 만들어 기록한다. 실패해도 던지지 않는다. */
export async function auditView(
  action: AuditViewAction,
  detail: AuditDetail = {},
  target: { userId?: string | null; table?: string | null } = {},
): Promise<void> {
  try {
    const { createClient } = await import('@/lib/supabase/server')
    const client = (await createClient()) as unknown as AuditRpcClient
    await logAudit(client, action, detail, target)
  } catch (e) {
    console.warn(`[audit] ${action} 기록 실패: ${e instanceof Error ? e.message : String(e)}`)
  }
}
