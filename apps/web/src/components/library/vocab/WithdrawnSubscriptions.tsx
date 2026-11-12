// apps/web/src/components/library/vocab/WithdrawnSubscriptions.tsx
// 회수된 단어장 구독(WP-A) — 원본 제목은 RLS 로 읽을 수 없어 구독일만 보인다. 담아 둔 단어(vocabularies)는
// 구독 해제와 무관하게 남는다(unsubscribeSet 정본). 해제는 기존 서버 액션(내 구독 행 삭제 · RLS own subs)만 쓴다.

'use client'

import { useState, useTransition } from 'react'
import { Archive } from 'lucide-react'
import { unsubscribeSet } from '@/app/(main)/library/vocab/actions'
import { WITHDRAWN_LABEL } from '@/lib/library/withdrawn'
import type { WithdrawnSubscription } from '@/hooks/useSubscribedSets'

function dateKo(iso: string): string {
  const d = iso.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.replace(/-/g, '.') : ''
}

export interface WithdrawnSubscriptionsProps {
  items: WithdrawnSubscription[]
  /** 해제 성공 뒤 같은 목록을 다시 읽는다 */
  onChanged: () => void
  /** 테스트 주입용 — 기본은 서버 액션 */
  unsubscribe?: (setId: string) => Promise<{ ok: boolean }>
}

export function WithdrawnSubscriptions({ items, onChanged, unsubscribe = unsubscribeSet }: WithdrawnSubscriptionsProps) {
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  if (items.length === 0) return null

  const remove = (setId: string) => {
    setBusy(setId)
    setFailed(null)
    startTransition(async () => {
      try {
        const r = await unsubscribe(setId)
        if (!r.ok) setFailed(setId)
        else onChanged()
      } catch {
        setFailed(setId)
      } finally {
        setBusy(null)
      }
    })
  }

  return (
    <section aria-labelledby="withdrawn-sets" data-withdrawn-sets className="flex w-full flex-col gap-2 rounded-[var(--r-lg)] border border-dashed border-[var(--bd)] bg-[var(--bg2)] px-4 py-3">
      <h2 id="withdrawn-sets" className="flex items-center gap-2 break-keep text-[14px] font-[700] text-[var(--t1)]">
        <Archive size={14} aria-hidden />
        {WITHDRAWN_LABEL} 단어장 {items.length}개
      </h2>
      <p className="break-keep text-[13px] text-[var(--t2)]">
        제공이 끝난 단어장이에요. 이미 담아 둔 단어는 단어장(WordVault)에 그대로 있어요. 구독을 정리해도 단어는 지워지지 않아요.
      </p>
      <ul role="list" className="flex flex-col gap-2">
        {items.map((it) => (
          <li key={it.setId} className="flex flex-wrap items-center justify-between gap-2">
            <span className="break-keep text-[13px] text-[var(--t1)]">
              {WITHDRAWN_LABEL} 단어장{dateKo(it.subscribedAt) ? ` · ${dateKo(it.subscribedAt)} 구독` : ''}
            </span>
            <button
              type="button"
              onClick={() => remove(it.setId)}
              disabled={busy === it.setId}
              className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] px-4 text-[13px] font-[700] text-[var(--t1)] hover:bg-[var(--bg)] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--bdf)]"
            >
              {busy === it.setId ? '정리하는 중' : '구독 정리'}
            </button>
            {failed === it.setId && (
              <p role="alert" className="w-full break-keep text-[12px] text-[var(--t1)]">
                구독을 정리하지 못했어요. 잠시 뒤 다시 눌러 주세요.
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
