// apps/web/src/app/admin/play/guide/DevReleasePanel.tsx
'use client'
// 개발 발행(PLAY_ADMIN_MASTER_DESIGN §4) — devReleaseGate 결과(통과·사유·경고)와 「개발 발행」·「개발 발행 해제」.
// 서버가 관문을 다시 판정하고 이전 해시 조건으로 elements.release 만 바꾼다. 운영 발행(status)은 그대로다.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import type { GateResult } from '@/lib/play-factory/guide-pack'

const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
interface Status { release: 'dev' | 'prod'; status: string; sha: string; gate: GateResult }

export function DevReleasePanel({ bundleId, bundleRevision, onChanged }: { bundleId: string; bundleRevision: number; onChanged: () => Promise<void> | void }) {
  const [st, setSt] = useState<Status | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/play/dev-release?id=${bundleId}`, { cache: 'no-store' })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error ?? '요청 실패')
      setSt(data)
    } catch (e) { setMsg(e instanceof Error ? e.message : '개발 발행 상태를 읽지 못했습니다') }
  }, [bundleId])
  useEffect(() => { void refresh() }, [refresh, bundleRevision])

  const act = async (action: 'release' | 'unrelease') => {
    if (busy || !st) return
    setBusy(true); setMsg('')
    try {
      const r = await fetch('/api/admin/play/dev-release', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: bundleId, action, expected_sha: st.sha }) })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error ?? '요청 실패')
      setMsg(action === 'release' ? '개발 발행했습니다(개발 환경에서만 읽힘)' : '개발 발행을 해제했습니다')
      await refresh()
      await onChanged()
    } catch (e) { setMsg(e instanceof Error ? e.message : '처리하지 못했습니다') } finally { setBusy(false) }
  }

  const open = st ? st.status === 'draft' || st.status === 'in_review' : false
  return (
    <section aria-label="개발 발행" className="break-keep space-y-2 rounded-lg border border-[var(--bd)] p-3 text-sm">
      <h4 className="font-semibold">개발 발행 · 지금 {st ? (st.release === 'dev' ? '개발 발행됨(release: dev)' : '표시 없음') : '확인 중'}</h4>
      <div role="status" aria-live="polite">
        <p className="font-semibold">개발 발행 관문: {st ? (st.gate.ok ? '통과' : `막힘 ${st.gate.reasons.length}건`) : '확인 중'}</p>
        {st && !st.gate.ok && <ul className="list-disc pl-5">{st.gate.reasons.map((r) => <li key={r}><code>{r}</code></li>)}</ul>}
        {st && (st.gate.warnings?.length ?? 0) > 0 && <p>경고 {st.gate.warnings!.length}건(막지 않음): {st.gate.warnings!.map((w) => <code key={w} className="mr-1">{w}</code>)}</p>}
      </div>
      <p className="text-[var(--t2)]">개발 발행은 개발 환경의 테스트 자녀에게만 보입니다. 운영 발행(승인)은 사람 확정·사람 검수가 따로 필요하며 이 단추는 상태를 바꾸지 않습니다. 관리자 계정만 누를 수 있습니다.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={busy || !st || !open || st.release === 'dev' || !st.gate.ok} onClick={() => void act('release')}>개발 발행</button>
        <button type="button" className={button} disabled={busy || !st || !open || st.release !== 'dev'} onClick={() => void act('unrelease')}>개발 발행 해제</button>
        <Link className={`${button} inline-flex items-center`} href="/admin/play/curation/dev-release">개발 발행 현황판</Link>
      </div>
      <p role="status" className="min-h-6">{msg}</p>
    </section>
  )
}
