// apps/web/src/components/library/books/BookPreviewDialog.tsx
'use client'

import { useEffect, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { BTN } from '@/components/ui/tines-kit'
import { IllustratedBookPreview } from '@/components/library/reader/IllustratedBookPreview'
import { BookAttribution } from '@/components/library/reader/BookAttribution'
import type { BookAttributionData } from '@/lib/library/book-attribution'
import type { IllustratedPage } from '@/lib/reader/illustrated-pages'
import { type ChapterContent, type ChapterListItem } from '@/lib/library/reader-queries'

interface Props {
  bookId: string
  title: string
  author?: string | null
  cefrLevel?: string | null
  wordCount?: number | null
  onClose: () => void
}

type PreviewState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; chapters: ChapterListItem[]; content: ChapterContent | null; pages: IllustratedPage[]; edition?: string; attribution?: BookAttributionData }

export function BookPreviewDialog({ bookId, title, author, onClose }: Props) {
  const [state, setState] = useState<PreviewState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    async function load() {
      try {
        const response = await fetch(`/api/library/books/${encodeURIComponent(bookId)}/preview`, { cache: 'no-store' })
        if (!response.ok) throw new Error('preview unavailable')
        const { chapters, content, pages, edition, attribution } = await response.json() as { chapters: ChapterListItem[]; content: ChapterContent | null; pages: IllustratedPage[]; edition?: string; attribution?: BookAttributionData }
        if (!cancelled) setState({ status: 'ready', chapters, content, pages, edition, attribution })
      } catch {
        if (!cancelled) setState({ status: 'error' })
      }
    }
    void load()
    return () => { cancelled = true }
  }, [bookId, attempt])

  return (
    <Dialog title={`${title} — 본문 미리보기`} size="xl" className="book-preview-sheet" onClose={onClose}
      footer={<button type="button" onClick={onClose} className="book-dialog-button book-dialog-button--secondary ml-auto">미리보기 닫기</button>}>
      {state.status === 'loading' && <p role="status" className="break-keep text-[var(--t2)]">첫 장을 불러오는 중…</p>}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="break-keep text-[var(--t2)]">미리보기를 불러오지 못했어요. 다시 시도해 주세요.</p>
          <button type="button" className={BTN.secondary} onClick={() => setAttempt(value => value + 1)}>다시 불러오기</button>
        </div>
      )}
      {state.status === 'ready' && (state.content ? (
        <>
          {state.edition === 'public-sample' && <p className="mb-3 break-keep text-xs text-[var(--t2)]">검수된 공개 샘플판{state.attribution?.sources[0] && <> · <a href={state.attribution.sources[0].url} target="_blank" rel="noopener noreferrer" className="underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">원문 출처</a></>}</p>}
          <IllustratedBookPreview bookId={bookId} content={state.content} pages={state.pages} title={title} author={author} />
          <BookAttribution attribution={state.attribution} />
        </>
      ) : <p role="status" className="break-keep text-[var(--t2)]">이 도서의 공개 본문을 지금 불러올 수 없어요. 도서 상세에서 읽기 가능 여부를 확인해 주세요.</p>)}
    </Dialog>
  )
}
