// apps/web/src/app/admin/play/guide/GuideReviewPanel.tsx
'use client'
// 이끎 검수(PLAY_GUIDE_PACK_CURATION_DESIGN §6) — 영어 / 사실 / 말투·안전. 검수자 계정·제작자 분리·영어≠사실은
// 서버가 인증된 계정으로 판정한다(canReview). 수업안 유사도는 검수 때 서버가 교사 안내를 읽어 계산하고 저장하지 않는다.
// 발행 관문(guidePublishGate) 결과를 보여 준다 — 관문을 못 넘으면 서버가 검수 대기 보내기·승인을 막는다.
import { useCallback, useEffect, useState } from 'react'
import { currentApprovals, type GateResult, type PlayGuidePack, type ReviewRole } from '@/lib/play-factory/guide-pack'
import { SAFETY_CHECKS, SAFETY_CHECK_LABEL, type SafetyCheck } from '@/lib/play-factory/guide-review'
import { restReviews } from '@/lib/play-factory/review-focus'
import { ConfirmRecords } from './ConfirmRecords'
import { ReviewFocus } from './ReviewFocus'

const input = 'min-h-11 w-full rounded-lg border border-[var(--bd)] bg-[var(--bg)] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]'
const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
export const ROLE_LABEL: Record<ReviewRole, string> = { english: '영어', fact: '사실', tone_safety: '말투·안전' }
const ROLE_HINT: Record<ReviewRole, string> = {
  english: '영어 한 문장과 「정말일까?」 문장이 자연스럽고 그 섬의 낱말 범위 안인가. 수업안 유사도도 함께 검사됩니다.',
  fact: '과학·수학·사회 내용과 헷갈리는 생각을 바로잡는 설명이 맞는가. 영어 검수와 다른 계정이어야 합니다.',
  tone_safety: '부모 대본의 말투, 잇기의 안전, 문화 배경. 점검표를 모두 확인해야 승인됩니다. 수업안 유사도도 함께 검사됩니다.',
}

const WARNING_LABEL: Record<string, string> = { 'loop.evidence_on_first_page': '근거 쪽이 표지·첫 쪽이라 세기·찾기의 답이 미리 보일 수 있습니다' }

export interface GuideStatus { gate: GateResult; inCSample: boolean; contentRevision: number | null }

export function GuideReviewPanel({ bundleId, bundleRevision, status, guide, elements, pages, onReviewed }: {
  bundleId: string
  /** 책 쪽 그림 — 3분 검수의 근거 쪽 번호 대조 */
  pages?: { image: string }[]
  bundleRevision: number
  status: string
  guide: PlayGuidePack
  /** 저장된 꾸러미 elements — bundle_core.reviews(꾸러미 핵심 검수) 표시용 */
  elements?: unknown
  onReviewed: () => Promise<void> | void
}) {
  const [gs, setGs] = useState<GuideStatus | null>(null)
  const [role, setRole] = useState<ReviewRole>('english')
  const [note, setNote] = useState('')
  const [changed, setChanged] = useState('')
  const [checks, setChecks] = useState<Partial<Record<SafetyCheck, boolean>>>({})
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const post = async (body: object) => {
    const r = await fetch('/api/admin/play/shelf', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await r.json()
    if (!r.ok) throw new Error(data.error ?? '요청 실패')
    return data
  }
  const refresh = useCallback(async () => {
    try { setGs(await post({ action: 'guide_status', id: bundleId })) } catch (e) { setMsg(e instanceof Error ? e.message : '관문을 읽지 못했습니다') }
  }, [bundleId])
  useEffect(() => { void refresh() }, [refresh, bundleRevision])

  const send = async (decision: 'approved' | 'changes_requested') => {
    if (busy) return
    setBusy(true); setMsg('')
    try {
      const out = await post({ action: 'review_guide', id: bundleId, revision: bundleRevision, role, decision, note, changed: changed.split(',').map((s) => s.trim()).filter(Boolean), checklist: role === 'tone_safety' ? checks : undefined })
      setMsg(`${ROLE_LABEL[role]} 검수를 기록했습니다${out.similarity ? ` · 수업안 겹침 ${out.similarity.score}` : ''}`)
      setNote(''); setChanged(''); setChecks({})
      await onReviewed()
    } catch (e) { setMsg(e instanceof Error ? e.message : '검수를 기록하지 못했습니다') } finally { setBusy(false) }
  }

  const rev = gs?.contentRevision ?? guide.contentRevision ?? bundleRevision
  const approvals = currentApprovals(guide, rev)
  const open = status === 'draft' || status === 'in_review'
  const rest = restReviews(guide)

  return (
    <section aria-label="이끎 검수" className="break-keep space-y-3 rounded-lg border border-[var(--bd)] p-3 text-sm">
      <h4 className="font-semibold">이끎 검수 · 내용 개정 r{rev} · 등급 {guide.grade}</h4>
      <p>제작자(마지막으로 이끎 내용을 고친 계정): <code>{guide.producer ?? '없음 — 먼저 초안을 저장하세요'}</code></p>
      {guide.grade === 'C' && gs && <p>C 등급 표본: {gs.inCSample ? '이 책은 표본입니다 — 영어·말투·안전 검수가 필요합니다' : '표본이 아닙니다'}</p>}
      <ReviewFocus guide={guide} revision={rev} bundleId={bundleId} bundleRevision={bundleRevision} open={open} pages={pages} onConfirmed={onReviewed} />
      <ConfirmRecords guide={guide} elements={elements} />
      <p>이 개정의 승인: {approvals.length ? approvals.map((a) => `${ROLE_LABEL[a.role]}(${a.actor.slice(0, 8)})`).join(' · ') : '없음'}</p>

      <div role="status" aria-live="polite" className="rounded-lg border border-[var(--bd)] p-2">
        <p className="font-semibold">발행 관문: {gs ? (gs.gate.ok ? '통과' : `막힘 ${gs.gate.reasons.length}건`) : '확인 중'}</p>
        {gs && !gs.gate.ok && <ul className="list-disc pl-5">{gs.gate.reasons.map((r) => <li key={r}><code>{r}</code></li>)}</ul>}
        {gs && !gs.gate.ok && <p className="text-[var(--t2)]">관문을 넘기 전에는 검수 대기 보내기·꾸러미 승인이 막힙니다.</p>}
        {gs && (gs.gate.warnings?.length ?? 0) > 0 && (
          <div className="mt-2">
            <p className="font-semibold">경고 {gs.gate.warnings!.length}건(발행은 막지 않음)</p>
            <ul className="list-disc pl-5">{gs.gate.warnings!.map((w) => <li key={w}><code>{w}</code>{WARNING_LABEL[w] ? ` — ${WARNING_LABEL[w]}` : ''}</li>)}</ul>
          </div>
        )}
      </div>

      {open ? (
        <div className="space-y-2">
          <div role="radiogroup" aria-label="검수 종류" className="flex flex-wrap gap-2">
            {(['english', 'fact', 'tone_safety'] as const).map((r) => (
              <label key={r} className="flex min-h-11 items-center gap-1 rounded-lg border border-[var(--bd)] px-3"><input type="radio" name={`guide-role-${bundleId}`} checked={role === r} onChange={() => setRole(r)} />{ROLE_LABEL[r]}</label>
            ))}
          </div>
          <p className="text-[var(--t2)]">{ROLE_HINT[role]}</p>
          {role === 'tone_safety' && (
            <fieldset className="space-y-1"><legend className="font-semibold">안전 점검표</legend>
              {SAFETY_CHECKS.map((k) => <label key={k} className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={!!checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} />{SAFETY_CHECK_LABEL[k]}</label>)}
            </fieldset>
          )}
          <label className="block space-y-1"><span className="block">검수 근거(제작자와 다른 계정)</span><input className={input} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} /></label>
          <label className="block space-y-1"><span className="block">고칠 칸(쉼표로, 선택 — 예: moments.open.en)</span><input className={input} value={changed} disabled={busy} onChange={(e) => setChanged(e.target.value)} /></label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={button} disabled={busy || !note.trim()} onClick={() => void send('approved')}>{ROLE_LABEL[role]} 승인</button>
            <button type="button" className={button} disabled={busy || !note.trim()} onClick={() => void send('changes_requested')}>고쳐 달라고 하기</button>
          </div>
        </div>
      ) : <p>초안·검수 대기 꾸러미만 이끎 검수를 받습니다.</p>}
      <p role="status" className="min-h-6">{msg}</p>

      {rest.length > 0 && (
        <details><summary className="min-h-11 cursor-pointer py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">나머지 검수 기록 {rest.length}건(짚은 곳은 위에)</summary>
          <ul className="space-y-1">{rest.map((r, i) => <li key={i}>r{r.revision} · {ROLE_LABEL[r.role]}{r.reviewer_kind === 'ai_review' ? ` · AI 검수(${r.ai_model ?? '모델 미상'}) — 관문에 세지 않음` : ''} · {r.decision === 'approved' ? '승인' : '고침 요청'} · {r.actor.slice(0, 8)} · {r.at.slice(0, 16).replace('T', ' ')}{r.similarityOk === false ? ' · 수업안 겹침' : ''}{r.safetyChecklist ? ' · 점검표 통과' : ''}{r.note ? ` — ${r.note}` : ''}{r.changed?.length ? ` (고칠 칸: ${r.changed.join(', ')})` : ''}</li>)}</ul>
        </details>
      )}
    </section>
  )
}
