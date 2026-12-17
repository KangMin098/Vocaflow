// apps/web/src/components/kids/guide/ReaderPages.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { Bookmark, Check, ChevronRight, LayoutGrid, X } from 'lucide-react'
import type { GuideBook } from './guide-types'

function readMarks(key: string | null, count: number): number[] {
  try {
    const saved: unknown = key && JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(saved) ? saved.filter(i => Number.isInteger(i) && i >= 0 && i < count) : []
  } catch { return [] }
}

export function ReaderPages({ book, page, through, childId, disabled, stop, go }: {
  book: GuideBook; page: number; through: number; childId?: string; disabled: boolean
  stop: () => void; go: (page: number) => void
}) {
  const count = book.pages.length
  const key = childId ? `everyen-play-marks:v1:${childId}:${book.id}:${book.revision}` : null
  const [marks, setMarks] = useState(() => readMarks(key, count))
  const [savedOnly, setSavedOnly] = useState(false)
  const available = marks.filter(i => i <= through + 1).length
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const marked = marks.includes(page)
  useEffect(() => {
    if (open) dialog.current?.querySelector<HTMLButtonElement>('[aria-current="page"]')?.focus()
  }, [open])
  function toggle() {
    const next = marked ? marks.filter(i => i !== page) : [...marks, page]
    setMarks(next)
    try { if (key) localStorage.setItem(key, JSON.stringify(next)) } catch { /* 이 책을 닫을 때까지 유지 */ }
  }
  function show() {
    stop()
    setSavedOnly(false)
    setOpen(true)
    dialog.current?.showModal()
  }
  if (count < 2) return <p className="guide-reader-count" aria-hidden>1 / 1</p>
  return <div className="reader-pages">
    <button ref={trigger} type="button" aria-haspopup="dialog" aria-label={`그림으로 쪽 찾기, ${count}쪽 중 ${page + 1}쪽`} disabled={disabled} onClick={show}>
      <LayoutGrid aria-hidden />{page + 1} / {count}
    </button>
    <button type="button" aria-label="이 쪽 책갈피" aria-pressed={marked} onClick={toggle}>
      <Bookmark aria-hidden fill={marked ? 'currentColor' : 'none'} />
    </button>
    <dialog ref={dialog} aria-label="그림으로 쪽 찾기" onClose={() => { setOpen(false); trigger.current?.focus() }}
      onCancel={e => e.stopPropagation()}
      onKeyDown={e => { if (e.key === 'Escape') e.stopPropagation() }}>
      <div className="reader-pages-bar">
        <LayoutGrid aria-hidden /><span>{page + 1} / {count}</span>
        {available > 0 && <button type="button" aria-label={`책갈피만 보기, ${available}개`} aria-pressed={savedOnly}
          onClick={() => setSavedOnly(value => !value)}>
          <Bookmark aria-hidden fill={savedOnly ? 'currentColor' : 'none'} />{available}
        </button>}
        <button type="button" aria-label="쪽 목록 닫기" onClick={() => dialog.current?.close()}><X aria-hidden size={30} /></button>
      </div>
      {open && <div key={String(savedOnly)} className="reader-pages-grid">
        {book.pages.slice(0, through + 2).map((item, i) => {
          const saved = marks.includes(i)
          if (savedOnly && !saved) return null
          const here = i === page
          return <button key={i} type="button" aria-label={`${i + 1}쪽${saved ? ', 책갈피' : ''}`}
            aria-current={here ? 'page' : undefined}
            onClick={() => { dialog.current?.close(); if (!here) go(i) }}>
            {/* 원서와 동일한 외부 삽화 주소를 사용하고 목록이 열린 동안만 불러온다. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading="lazy" src={item.image} alt="" />
            {saved && <Bookmark className="reader-pages-mark" fill="currentColor" aria-hidden />}
            <span>{here && <Check aria-hidden size={19} />}{i + 1}{i > through && <ChevronRight aria-hidden size={19} />}</span>
          </button>
        })}
      </div>}
    </dialog>
  </div>
}
