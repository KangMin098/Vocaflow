// apps/web/src/app/admin/csat/j07-human-decision/page.tsx
//
// **J07 사람 결정 기록(rights 8 + gold 6 = 14건).** 사람 본인 관리자 계정으로 로그인해 버튼 한 번으로 기록한다.
// 인자는 CLI(scripts/csat/j07/c-bundle.mjs --stage human)와 같은 lib/csat/authored/j07-c-bundle.ts 의 stageCalls('human').
// 현재 기록 상태는 관리자 쿠키 세션으로 읽는다(service_role 없음). 쓰기는 POST /api/admin/csat/j07-human-decision 만.

import { AdminScreenHelp } from '@/components/admin/AdminScreenHelp'
import { deniedHumanAccount, loadJ07Pack, readJ07Status, type J07Db } from '@/lib/admin/j07-human-decision'
import { requireAdmin } from '@/lib/auth/require-admin'
import { J07_EVIDENCE_REF, J07_FILE_SHA256, J07_SET_REVISION } from '@/lib/csat/authored/j07-c-bundle'
import { createClient } from '@/lib/supabase/server'

import { J07DecisionClient, type J07Row } from './J07DecisionClient'

export const dynamic = 'force-dynamic'

export default async function J07HumanDecisionPage() {
  const admin = await requireAdmin('/admin/csat/j07-human-decision')
  // 서버가 POST 에서 거부할 계정이면 화면에서도 미리 알리고 기록을 막는다(같은 규칙 · 사유 코드만 · 이메일은 싣지 않는다)
  const denied = deniedHumanAccount({ id: admin.id, email: admin.email })
  const pack = loadJ07Pack()
  let rows: J07Row[] = []
  let statusError: string | null = pack.ok ? null : pack.reason
  let unregistered: string[] = []
  if (pack.ok) {
    try {
      const status = await readJ07Status((await createClient()) as unknown as J07Db, pack.items)
      unregistered = pack.items.filter((s) => !status.registered.includes(s.ref)).map((s) => s.ref)
      rows = status.calls.map((c) => {
        const s = pack.items.find((x) => x.ref === c.ref)!
        return {
          key: c.key, ref: c.ref, itemId: s.item.id, role: s.item.role,
          kind: String(c.args.p_kind), basis: String(c.args.p_basis), scope: (c.args.p_scope as string[]).join(' · '),
          subject: String(c.args.p_subject_hash), recorded: c.recorded, decisionId: c.decisionId,
        }
      })
    } catch {
      statusError = 'status_unavailable'
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-[18px] font-[800] text-[var(--t1)]">J07 사람 결정 기록</h2>
          <p className="mt-1 max-w-[720px] break-keep text-[13px] text-[var(--t2)]">
            세트 {J07_SET_REVISION} 의 8문항에 대한 권리 8건 · Gold 6건을 내 계정으로 기록해요. 결정 근거는{' '}
            <code className="text-[12px]">{J07_EVIDENCE_REF}</code>(사용자 채택 2026-11-12) · 팩 SHA{' '}
            <code className="text-[12px]">{J07_FILE_SHA256.slice(0, 12)}…</code>
          </p>
        </div>
        <AdminScreenHelp screen="csat-j07-human-decision" />
      </header>
      <J07DecisionClient rows={rows} statusError={statusError} unregistered={unregistered} denied={denied} />
    </div>
  )
}
