// apps/web/src/app/admin/play/kid-judge/KidJudgeQueue.tsx
// 아이용 판정 대기열 — 책마다 쪽 글·걸림 낱말·기계 제안(ai_review)을 보고 사람이 판정을 고른 뒤 한 번에 저장한다.
// 「제안 채우기」는 고르기만 채운다(저장 아님). 저장은 언제나 사람이 누른 판정만 보낸다.
'use client'

import { useMemo, useState } from 'react'

import { KID_AI_VERDICT_KO, KID_BANDS, KID_BAND_KO, KID_JUDGE_BATCH_MAX, flaggedPages, type KidAiSuggestion, type KidBand, type KidSuggestion } from '@/lib/play-factory/kid-judge'

export interface KidQueueItem {
  id: string
  title: string
  source: string
  status: string
  level: string
  loop: string
  rights: boolean
  pages: string[]
  suggestion: KidSuggestion
  /** 두 AI 독립 제안(ai_review) — 판정 아님. */
  ai?: KidAiSuggestion | null
}

const BTN = 'inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]'

export function KidJudgeQueue({ items }: { items: KidQueueItem[] }) {
  const [picked, setPicked] = useState<Record<string, KidBand>>({})
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<Set<string>>(new Set())
  const open = useMemo(() => items.filter((i) => !done.has(i.id)), [items, done])
  const count = Object.keys(picked).length

  const pick = (id: string, band: KidBand) => setPicked((p) => { const n = { ...p }; if (n[id] === band) delete n[id]; else n[id] = band; return n })
  const fillSuggestions = () => setPicked((p) => { const n = { ...p }; for (const i of open.slice(0, KID_JUDGE_BATCH_MAX)) if (i.suggestion.band && !n[i.id]) n[i.id] = i.suggestion.band; return n })

  async function save() {
    const decisions = Object.entries(picked).slice(0, KID_JUDGE_BATCH_MAX).map(([id, band]) => ({ id, band }))
    if (decisions.length === 0) return
    setBusy(true); setStatus(null)
    try {
      const res = await fetch('/api/admin/play/kid-judge', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decisions }) })
      const json = (await res.json()) as { saved?: number; skipped?: { id: string; why: string }[]; error?: string }
      if (!res.ok) throw new Error(json.error ?? '저장 실패')
      const sent = new Set(decisions.map((d) => d.id))
      setDone((d) => new Set([...d, ...sent]))
      setPicked((p) => Object.fromEntries(Object.entries(p).filter(([id]) => !sent.has(id))))
      setStatus(`저장 ${json.saved ?? 0}권 · 건너뜀 ${json.skipped?.length ?? 0}권`)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : '저장 실패')
    } finally { setBusy(false) }
  }

  return (
    <section aria-label="판정 대기열">
      <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center gap-3 border-b border-[var(--bd)] bg-[var(--bg)] py-3">
        <span className="text-[13px] text-[var(--t2)]">대기 {open.length}권 · 고른 판정 {count}권</span>
        <button type="button" className={`${BTN} border-[var(--bd)]`} onClick={fillSuggestions}>제안 채우기(저장 아님)</button>
        <button type="button" className={`${BTN} border-[var(--p)] bg-[var(--p-light)] font-[600]`} disabled={busy || count === 0} onClick={save}>{busy ? '저장 중…' : `고른 판정 저장(최대 ${KID_JUDGE_BATCH_MAX})`}</button>
        {status && <span role="status" className="text-[13px]">{status}</span>}
      </div>
      {open.length === 0 && <p className="text-[14px] text-[var(--t2)]">판정할 책이 없습니다.</p>}
      <ul className="space-y-3">
        {open.map((i) => {
          const flagged = flaggedPages(i.pages, i.suggestion.flags)
          return (
            <li key={i.id} className="rounded-[var(--r-md)] border border-[var(--bd)] p-4">
              <div className="flex flex-wrap items-baseline gap-2">
                <strong className="break-keep text-[15px]">{i.title}</strong>
                <span className="text-[12px] text-[var(--t2)]">{i.source} · {i.status} · {i.level} · {i.loop}</span>
                {!i.rights && <span className="text-[12px] font-[600] text-[var(--t1)]">권리 관문 밖(CC BY 아님 — 판정해도 꾸러미 불가)</span>}
              </div>
              <p className="mt-1 break-keep text-[13px]">
                기계 제안(ai_review): <b>{i.suggestion.band ? KID_BAND_KO[i.suggestion.band] : '없음 — 직접 판단'}</b> · {i.suggestion.reason}
                {i.suggestion.flags.length > 0 && <> · 걸림: {i.suggestion.flags.map((f) => `${f.word}(${f.topic})`).join(', ')} · 쪽 {flagged.join(', ')}</>}
              </p>
              {i.ai && (
                <ul aria-label="AI 제안(ai_review)" className="mt-1 space-y-0.5 break-keep text-[13px]">
                  {([['Claude', i.ai.claude], ['Codex', i.ai.codex]] as const).map(([who, o]) => (
                    <li key={who}>AI 제안 {who}(ai_review · {o?.ai_model ?? '없음'}): <b>{o ? KID_AI_VERDICT_KO[o.verdict] : '없음'}</b>{o ? ` · ${o.reasons}` : ''}{o && o.flag_pages.length > 0 ? ` · 쪽 ${o.flag_pages.join(', ')}` : ''}</li>
                  ))}
                  <li className="text-[var(--t2)]">{i.ai.agree ? `두 AI 같음: ${KID_AI_VERDICT_KO[i.ai.agree]}` : '두 AI 다름 — 본문을 직접 보세요'} · 판정이 아니며 저장되지 않습니다</li>
                </ul>
              )}
              <details className="mt-2">
                <summary className="cursor-pointer text-[13px] text-[var(--t2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]">쪽 글 {i.pages.length}쪽 보기</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px]">
                  {i.pages.map((p, n) => <li key={n} className={flagged.includes(n + 1) ? 'font-[600]' : undefined}>{p || '(글 없음)'}</li>)}
                </ol>
              </details>
              <div role="group" aria-label={`${i.title} 판정`} className="mt-3 flex flex-wrap gap-2">
                {KID_BANDS.map((b) => (
                  <button key={b} type="button" aria-pressed={picked[i.id] === b} onClick={() => pick(i.id, b)} className={`${BTN} ${picked[i.id] === b ? 'border-[var(--p)] bg-[var(--p-light)] font-[600]' : 'border-[var(--bd)]'}`}>{KID_BAND_KO[b]}</button>
                ))}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
