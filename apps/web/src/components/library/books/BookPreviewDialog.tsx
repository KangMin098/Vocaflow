// apps/web/src/components/library/books/BookPreviewDialog.tsx
'use client'

import { useEffect, useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { BTN } from '@/components/ui/tines-kit'
import { BookContentReader } from '@/components/library/reader/BookContentReader'
import { createClient } from '@/lib/supabase/client'
import { getChapterContent, listChapters, type ChapterContent, type ChapterListItem } from '@/lib/library/reader-queries'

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
  | { status: 'ready'; chapters: ChapterListItem[]; content: ChapterContent | null; isLoggedIn: boolean }

export function BookPreviewDialog({ bookId, title, author, cefrLevel, wordCount, onClose }: Props) {
  const [state, setState] = useState<PreviewState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    async function load() {
      try {
        const client = createClient()
        const [chapters, content, auth] = await Promise.all([
          listChapters(client, bookId),
          getChapterContent(client, bookId, 1),
          client.auth.getUser(),
        ])
        if (!cancelled) setState({ status: 'ready', chapters, content, isLoggedIn: !!auth.data.user })
      } catch {
        if (!cancelled) setState({ status: 'error' })
      }
    }
    void load()
    return () => { cancelled = true }
  }, [bookId, attempt])

  return (
    <Dialog title={`${title} — 본문 미리보기`} size="xl" onClose={onClose}
      footer={<button type="button" onClick={onClose} className={`${BTN.secondary} ml-auto`}>미리보기 닫기</button>}>
      {state.status === 'loading' && <p role="status" className="break-keep text-[var(--t2)]">첫 장을 불러오는 중…</p>}
      {state.status === 'error' && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="break-keep text-[var(--t2)]">미리보기를 불러오지 못했어요. 다시 시도해 주세요.</p>
          <button type="button" className={BTN.secondary} onClick={() => setAttempt(value => value + 1)}>다시 불러오기</button>
        </div>
      )}
      {state.status === 'ready' && (
        <BookContentReader libraryBookId={bookId} bookTitle={title} bookAuthor={author ?? null}
          cefrLevel={cefrLevel ?? null} totalWordCount={wordCount ?? 0} chapters={state.chapters}
          initialContent={state.content} isLoggedIn={state.isLoggedIn} mode="user-preview" />
      )}
    </Dialog>
  )
}
