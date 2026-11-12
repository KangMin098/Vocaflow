// apps/web/src/app/admin/csat/j07-human-decision/J07DecisionClient.tsx
'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export interface J07Row {
  key: string; ref: string; itemId: string; role: string
  kind: string; basis: string; scope: string; subject: string
  recorded: boolean; decisionId: string | null
}
interface Result { key: string; status: 'skipped' | 'recorded' | 'failed'; error?: string }

const ERROR_TEXT: Record<string, string> = {
  pack_unavailable: '팩 파일을 읽을 수 없어요.',
  pack_sha_mismatch: '팩 파일이 사람 결정 뒤 바뀌었어요 — 기록할 수 없어요.',
  set_revision_mismatch: '세트 revision 이 결정 대상과 달라요.',
  pack_invalid: '팩 파일 형식이 올바르지 않아요.',
  status_unavailable: '현재 기록 상태를 읽지 못했어요.',
}

/** 서버 deniedHumanAccount 사유 — POST 가 403 not_human_account 로 거부하는 계정 */
const DENIED_TEXT: Record<string, string> = {
  deny_listed_uid: '이 계정은 개발 검수·AI 계정 목록에 있어 사람 결정을 기록할 수 없어요.',
  deny_listed_email: '이 계정은 개발 검수·AI 계정 목록에 있어 사람 결정을 기록할 수 없어요.',
  dev_account_email: '개발 검수·AI 계정으로는 사람 결정을 기록할 수 없어요 — 본인 관리자 계정으로 로그인해 주세요.',
  email_unknown: '로그인 계정의 이메일을 확인할 수 없어 사람 결정을 기록할 수 없어요.',
}

export function J07DecisionClient({ rows, statusError, unregistered, denied = null }: { rows: J07Row[]; statusError: string | null; unregistered: string[]; denied?: string | null }) {
  const router = useRouter()
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [results, setResults] = useState<Result[]>([])
  const pending = rows.filter((r) => !r.recorded).length
  const blocked = Boolean(statusError) || Boolean(denied) || unregistered.length > 0 || rows.length === 0
  const disabled = blocked || !confirmed || busy || pending === 0

  async function submit() {
    setBusy(true)
    setMessage(null)
    setResults([])
    try {
      const res = await fetch('/api/admin/csat/j07-human-decision', {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ confirm: true }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        recorded?: number; skipped?: number; failed?: number; results?: Result[]; message?: string; error?: string
      }
      setResults(data.results ?? [])
      setMessage(res.ok
        ? `기록 ${data.recorded ?? 0}건 · 이미 기록됨 ${data.skipped ?? 0}건`
        : `실패(${res.status}): ${data.message ?? data.error ?? '알 수 없는 오류'}${data.failed ? ` · 실패 ${data.failed}건 — 다시 누르면 이어서 기록해요` : ''}`)
      router.refresh()
    } catch {
      setMessage('요청을 보내지 못했어요.')
    } finally {
      setBusy(false)
    }
  }

  const resultOf = (key: string) => results.find((r) => r.key === key)
  const th = 'py-2 pr-3 font-[600]'
  return (
    <section className="flex flex-col gap-4">
      {denied && <p role="alert" data-testid="j07-denied" data-reason={denied} className="break-keep text-[13px] text-[#9C3A30]">{DENIED_TEXT[denied] ?? DENIED_TEXT.dev_account_email}</p>}
      {statusError && <p role="alert" className="break-keep text-[13px] text-[#9C3A30]">{ERROR_TEXT[statusError] ?? statusError}</p>}
      {unregistered.length > 0 && (
        <p role="alert" className="break-keep text-[13px] text-[#9C3A30]">등록 단계가 끝나지 않은 문항이 있어요: {unregistered.join(', ')}</p>
      )}
      <table className="w-full border-collapse text-left text-[12px]">
        <thead>
          <tr className="border-b border-[var(--line)] text-[var(--t2)]">
            <th className={th}>문항</th><th className={th}>역할</th><th className={th}>종류</th>
            <th className={th}>근거(basis)</th><th className={th}>범위(scope)</th><th className={th}>대상 해시</th>
            <th className={th}>현재 상태</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const res = resultOf(r.key)
            return (
              <tr key={r.key} className="border-b border-[var(--line)] text-[var(--t1)]">
                <td className="py-2 pr-3 font-mono">{r.itemId}</td>
                <td className="py-2 pr-3">{r.role}</td>
                <td className="py-2 pr-3">{r.kind === 'gold' ? 'Gold' : '권리'}</td>
                <td className="py-2 pr-3 font-mono">{r.basis}</td>
                <td className="py-2 pr-3">{r.scope}</td>
                <td className="py-2 pr-3 font-mono" title={r.subject}>{r.subject.slice(0, 10)}…</td>
                <td className="py-2 pr-3">
                  {res?.status === 'failed' ? `실패 — ${res.error ?? ''}` : r.recorded ? `기록됨 ${r.decisionId?.slice(0, 8) ?? ''}` : '미기록'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="text-[13px] text-[var(--t2)]" data-testid="j07-summary">등록 {rows.length === 0 ? 0 : new Set(rows.map((r) => r.ref)).size - unregistered.length}/{new Set(rows.map((r) => r.ref)).size}문항 · 전체 {rows.length}건 · 미기록 {pending}건</p>
      <label className="flex min-h-[44px] items-center gap-2 text-[13px] text-[var(--t1)]">
        <input type="checkbox" className="min-h-[44px] min-w-[44px] focus-visible:outline focus-visible:outline-2" checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)} disabled={blocked || pending === 0} />
        내가 직접 검토·결정했다
      </label>
      <div>
        <button type="button" onClick={submit} disabled={disabled}
          className="min-h-[44px] rounded-md bg-[var(--p)] px-4 text-[13px] font-[700] text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40">
          {busy ? '기록 중…' : '사람 결정 14건 기록'}
        </button>
      </div>
      {message && <p role="status" className="break-keep text-[13px] text-[var(--t1)]">{message}</p>}
    </section>
  )
}
