// apps/web/src/app/admin/play/voice-queue/EnqueueButton.tsx
'use client'

import { useState } from 'react'

/** 「대기열에 넣기」 — 책 한 권의 두 벌 낭독을 inbox 에 적는다(소리는 만들지 않는다). */
export function EnqueueButton({ bookId, title, requested }: { bookId: string; title: string; requested: boolean }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>(requested ? 'done' : 'idle')
  const [msg, setMsg] = useState('')
  async function put() {
    setState('busy')
    try {
      const res = await fetch('/api/admin/play/voice-queue', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ book_id: bookId, sets: ['clear', 'story'] }) })
      const json = (await res.json()) as { error?: string }
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`)
      setState('done')
    } catch (e) {
      setState('error')
      setMsg(e instanceof Error ? e.message : '실패')
    }
  }
  if (state === 'done') return <span className="text-sm text-[var(--t2)]">넣기 요청됨</span>
  return <span className="inline-flex items-center gap-2">
    <button type="button" onClick={put} disabled={state === 'busy'} aria-label={`${title} 대기열에 넣기`} className="min-h-11 rounded-lg border border-[var(--bd)] px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)] disabled:opacity-60">
      {state === 'busy' ? '넣는 중…' : '대기열에 넣기'}
    </button>
    {state === 'error' ? <span role="alert" className="text-sm text-[var(--risk,#9C3A30)]">{msg}</span> : null}
  </span>
}
