// apps/web/src/components/admin/PlayAgeBandQueue.tsx
'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { AdminPlayDraft } from '@/lib/admin/play-pipeline'
import { track } from '@/lib/analytics/client'

export function PlayAgeBandQueue({ drafts, available }: { drafts: AdminPlayDraft[]; available: boolean }) {
  const router = useRouter()
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  async function decide(draft: AdminPlayDraft, decision: 'approved' | 'rejected') {
    if (busy) return
    const reason = (notes[draft.id] ?? '').trim()
    if (reason.length < 20) { setMessage('자산을 직접 확인한 판정 근거를 20자 이상 적어 주세요.'); return }
    setBusy(draft.id); setMessage('')
    track({ name: 'screen_viewed', props: { screen: 'other', group: 'app', known: false, adminInteraction: 'age_band' } })
    try {
      const response = await fetch('/api/admin/play', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'age_band', id: draft.id, revision: draft.revision, decision, notes: reason }) })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error ?? '판정을 저장하지 못했습니다.')
      setMessage('판정을 저장했습니다. 현재 명세에 결속된 결과가 공장 조립·발행 관문에 반영됩니다.')
      router.refresh()
    } catch (error) { setMessage(error instanceof Error ? error.message : '저장하지 못했습니다.') }
    finally { setBusy(null) }
  }
  if (!available) return <p role="status" className="rounded border border-dashed border-[var(--bd)] p-4">Play 자산 조회 불가 — 승인된 공장 DB 상태를 확인하세요.</p>
  return <section aria-label="Play 자산 판정" className="space-y-4">
    <p className="break-keep text-sm text-[var(--t2)]">최근 수정 초안 최대 50건입니다. 낱말 kid_safe는 사전의 판정을 재사용합니다. 여기서는 초안의 그림·음성·활동 맥락을 확인하여 아이 적합성을 판정합니다. 명세가 바뀌면 기존 판정은 다시 필요합니다.</p>
    {message && <p role="status" className="break-keep text-sm">{message}</p>}
    {!drafts.length && <p className="text-sm">판정할 Play 초안이 없습니다.</p>}
    {drafts.map(draft => <article key={`${draft.id}-${draft.revision}`} className="rounded border border-[var(--bd)] p-4">
      <h2 className="font-semibold">{draft.title} · V{draft.vLevel} · r{draft.revision}</h2>
      <p className="mt-1 break-keep text-sm">{draft.islandId} / {draft.levelId} / {draft.unitId} · {draft.state}</p>
      <p className="mt-1 text-sm">핵심 낱말: {draft.words.join(', ')}</p>
      <p className="mt-2 text-sm">{draft.ageBandReview?.current ? `현재 명세: ${draft.ageBandReview.decision === 'approved' ? '아이 적합 승인' : '아이 적합 반려'}` : draft.ageBandReview ? '명세 변경: 재판정 필요' : '아이 적합성 미판정'}</p>
      {draft.ageBandReview && <p className="mt-1 break-keep text-sm text-[var(--t2)]">직전 근거: {draft.ageBandReview.notes} · 판정 대상 r{draft.ageBandReview.sourceRevision}</p>}
      <Link href={`/admin/play?draft=${encodeURIComponent(draft.id)}`} className="inline-flex min-h-11 items-center text-sm underline focus-visible:outline focus-visible:outline-2">이 초안의 실제 그림·음성·5일 활동 확인</Link>
      <label className="mt-2 block text-sm" htmlFor={`play-age-${draft.id}`}>판정 근거 (20자 이상)</label>
      <textarea id={`play-age-${draft.id}`} className="mt-1 block min-h-24 w-full rounded border border-[var(--bd)] bg-[var(--bg)] p-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]" value={notes[draft.id] ?? ''} maxLength={4000} onChange={event => setNotes(value => ({ ...value, [draft.id]: event.target.value }))} disabled={busy !== null}/>
      <div className="mt-2 flex flex-wrap gap-2">{(['approved', 'rejected'] as const).map(decision => <button key={decision} type="button" disabled={busy !== null || (notes[draft.id] ?? '').trim().length < 20} onClick={() => void decide(draft, decision)} className="min-h-11 rounded border border-[var(--bd)] px-4 text-sm focus-visible:outline focus-visible:outline-2 disabled:opacity-50">{busy === draft.id ? '저장 중' : decision === 'approved' ? '아이 적합 승인' : '아이 적합 반려'}</button>)}</div>
    </article>)}
  </section>
}
