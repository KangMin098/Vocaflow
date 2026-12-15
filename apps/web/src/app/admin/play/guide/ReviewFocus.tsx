// apps/web/src/app/admin/play/guide/ReviewFocus.tsx
'use client'
// 사람 검수 3분(PLAY_ADMIN_MASTER_DESIGN §4 · 지시 차례 2 P1) — 이끎 검수 칸 맨 위에서 세 가지만 먼저 본다.
// ① AI 검수가 짚은 곳 ② 근거 쪽 그림 위 번호를 눈으로 대조하고 「모두 확정」 ③ 들어 볼 소리(연출 대사·이름).
// 확정은 서버 confirm_page_notes(confirmPageNotes · 사람 확정)이고 관문·계정 분리 규칙은 그대로다.
import { useState } from 'react'
import { LOOP_RULES, type PlayGuidePack } from '@/lib/play-factory/guide-pack'
import { aiFlaggedReviews, clipsToListen, notesConfirmState, voiceClipCount } from '@/lib/play-factory/review-focus'

const button = 'min-h-11 rounded-lg border border-[var(--bd)] px-4 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-40'
const ROLE: Record<string, string> = { english: '영어', fact: '사실', tone_safety: '말투·안전' }
const VOICE_LABEL: Record<string, string> = { open: '열기 영어', point: '짚기 영어', link: '잇기 영어', pipOpen: '핍 · 열기', pipPoint: '핍 · 짚기', pipLink: '핍 · 잇기', misconception: '「정말일까?」' }

export function ReviewFocus({ guide, revision, bundleId, bundleRevision, open, pages, onConfirmed }: {
  guide: PlayGuidePack
  revision: number
  bundleId: string
  bundleRevision: number
  open: boolean
  pages?: { image: string }[]
  onConfirmed: () => Promise<void> | void
}) {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const flags = aiFlaggedReviews(guide, revision)
  const clips = clipsToListen(guide)
  const total = voiceClipCount(guide)
  const loop = guide.loop
  const needsNotes = !!(loop && LOOP_RULES[loop.kind]?.needsNotes)
  const notes = guide.page_notes
  const st = notesConfirmState(notes, needsNotes)
  const image = loop ? pages?.[loop.evidence_page]?.image : undefined

  const confirmAll = async () => {
    if (busy) return
    setBusy(true); setMsg('')
    try {
      const r = await fetch('/api/admin/play/shelf', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'confirm_page_notes', id: bundleId, revision: bundleRevision }) })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error ?? '확정하지 못했습니다')
      setMsg(`점 ${st.pointCount}개를 모두 확정했습니다 — 확정자·시각은 서버가 적었습니다`)
      await onConfirmed()
    } catch (e) { setMsg(e instanceof Error ? e.message : '확정하지 못했습니다') } finally { setBusy(false) }
  }

  return (
    <div className="space-y-3 rounded-lg border-2 border-[var(--p)] p-3 break-keep">
      <h5 className="font-semibold">3분 검수 — 짚은 곳 · 그림 대조 · 들을 소리</h5>

      <section aria-label="AI 검수가 짚은 곳" className="space-y-1">
        <p className="font-semibold">① AI 검수가 짚은 곳 {flags.length}건{flags.length ? '' : ' — 먼저 볼 곳이 없습니다'}</p>
        {flags.length > 0 && (
          <ul className="space-y-1">
            {flags.map((f, i) => (
              <li key={i} className="rounded border border-[var(--bd)] p-2">
                <span className="font-semibold">{ROLE[f.role]}</span> · {f.decision === 'approved' ? '승인(메모 있음)' : '고침 요청'}{f.current ? '' : ' · 옛 개정 지적'}{f.aiModel ? ` · ${f.aiModel}` : ''}
                {f.note && <p>{f.note}</p>}
                {f.changed && <p className="text-[var(--t2)]">고칠 칸: <code>{f.changed.join(', ')}</code></p>}
              </li>
            ))}
          </ul>
        )}
        <p className="text-[var(--t2)]">AI 검수는 관문에 세지 않습니다 — 아래에서 사람 계정으로 다시 기록합니다.</p>
      </section>

      {needsNotes && (
        <section aria-label="쪽 주석 대조" className="space-y-2">
          <p className="font-semibold">② 쪽 주석 — {loop!.evidence_page + 1}쪽 그림 위 번호 {st.pointCount}개를 눈으로 대조</p>
          {image ? (
            <div className="relative mx-auto w-full max-w-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt={`${loop!.evidence_page + 1}쪽 근거 그림`} className="block w-full rounded" />
              {notes?.items.map((it, i) => (
                <span key={i} aria-hidden="true" className="absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-black/70 text-xs font-semibold text-white" style={{ left: `${it.x}%`, top: `${it.y}%` }}>{i + 1}</span>
              ))}
            </div>
          ) : <p className="text-[var(--t2)]">근거 쪽 그림이 없습니다 — 아래 이름 목록으로만 대조합니다.</p>}
          {(notes?.items.length ?? 0) > 0 && (
            <ol className="flex flex-wrap gap-2" aria-label="번호와 이름">
              {notes!.items.map((it, i) => <li key={i} className="rounded border border-[var(--bd)] px-2 py-1"><span className="font-semibold">{i + 1}</span> <span lang="en">{it.label}</span>{it.group ? ` · ${it.group}` : ''}</li>)}
            </ol>
          )}
          <p>{st.confirmed ? '사람 확정됨' : st.aiOnly ? 'AI 확정만 있음 — 사람 확정이 필요합니다' : '미확정'}</p>
          {open && <button type="button" className={button} disabled={busy || !st.canConfirmAll} onClick={() => void confirmAll()}>모두 확정(점 {st.pointCount}개)</button>}
          <p role="status" aria-live="polite" className="min-h-5">{msg}</p>
        </section>
      )}

      <section aria-label="들어 볼 소리" className="space-y-1">
        <p className="font-semibold">③ 들어 볼 소리 {clips.length}개 / 클립 {total}개 — 연출 대사와 이름이 든 문장만</p>
        {clips.length > 0 ? (
          <ul className="space-y-1">
            {clips.map((c) => (
              <li key={c.key}>{VOICE_LABEL[c.key]} · {c.reason === 'name' ? '이름' : '연출'} — <span lang={c.reason === 'name' || c.key === 'misconception' ? 'en' : undefined}>{c.text || '(문장 없음)'}</span> <code className="text-[var(--t2)]">{c.clipId}</code></li>
            ))}
          </ul>
        ) : <p className="text-[var(--t2)]">들어 볼 클립이 없습니다.</p>}
      </section>
    </div>
  )
}
