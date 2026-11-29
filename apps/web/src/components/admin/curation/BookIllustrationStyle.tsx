// apps/web/src/components/admin/curation/BookIllustrationStyle.tsx
'use client'

import { useState, type FormEvent } from 'react'
import { isIllustrationStyle, type IllustrationStyle } from '@/lib/reader/illustration-preference'

interface Props {
  bookId: string
  current: IllustrationStyle
  choices: readonly { style: IllustrationStyle; chapters: number; pages: number }[]
}

export function BookIllustrationStyle({ bookId, current, choices }: Props) {
  const [saved, setSaved] = useState(current)
  const [style, setStyle] = useState(current)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/api/admin/library/illustration-style', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookId, style }),
      })
      const result = await response.json()
      if (!response.ok) {
        setMessage(result.message ?? '삽화 판본을 저장하지 못했습니다.')
        return
      }
      setSaved(style)
      setMessage('독서 화면의 삽화 판본을 저장했습니다.')
    } catch {
      setMessage('삽화 판본을 저장하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-3 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        독서 화면 삽화
        <select
          value={style}
          onChange={event => { if (isIllustrationStyle(event.target.value)) setStyle(event.target.value) }}
          disabled={busy}
          className="min-h-11 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-3 text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          {choices.map(choice => (
            <option key={choice.style} value={choice.style}>
              {choice.style === 'base' ? '기본판' : '영화판'} ({choice.chapters}장 · {choice.pages}쪽)
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={busy || style === saved} className="min-h-11 rounded-[var(--r-sm)] border border-[var(--bd)] px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:opacity-50">
        {busy ? '저장 중' : '적용'}
      </button>
      <p role="status" className="break-keep self-center text-sm text-[var(--t2)]">{message}</p>
    </form>
  )
}
