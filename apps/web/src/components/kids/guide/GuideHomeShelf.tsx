// apps/web/src/components/kids/guide/GuideHomeShelf.tsx
'use client'
// 홈: 이끎이 붙은 오늘의 책 입구 + 우편 자리의 잇기 카드(「해 봤어요」). 이끎 책이 없으면 아무것도 그리지 않는다.
import { useCallback, useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { GuideBookFlow, type GuideFlowActions } from './GuideBookFlow'
import { PlayGuideMailCard } from './PlayGuideMailCard'
import type { GuideBook } from './guide-types'
import './guide.css'
import './guide-flow.css'

export interface GuideMailView { bookId: string; readAt: string; title: string; en: string; pipKo: string; done: boolean; reply?: string | null }
export interface GuideHomeActions extends GuideFlowActions {
  books: () => Promise<GuideBook[]>
  mail: () => Promise<GuideMailView[]>
  linkDone: (bookId: string, readAt: string) => Promise<unknown>
}

/** 아직 끝내지 않은 첫 이끎 책(우편에 카드가 있는 책은 읽은 책) */
export function nextGuideBook(books: readonly GuideBook[], mail: readonly GuideMailView[]): GuideBook | null {
  const read = new Set(mail.map(item => item.bookId))
  return books.find(book => book.guide && !read.has(book.id)) ?? null
}

export function GuideHomeShelf({ childId, actions }: { childId: string; actions: GuideHomeActions }) {
  const [books, setBooks] = useState<GuideBook[]>([])
  const [mail, setMail] = useState<GuideMailView[]>([])
  const [open, setOpen] = useState<GuideBook | null>(null)
  const refresh = useCallback(() => {
    void Promise.all([actions.books(), actions.mail()]).then(([b, m]) => { setBooks(b); setMail(m) }).catch(() => undefined)
  }, [actions])
  useEffect(() => { refresh() }, [refresh])
  const next = nextGuideBook(books, mail)
  if (!next && !mail.length) return null
  return <section className="play-guide-home" aria-label="오늘의 책과 우편">
    {next && <button type="button" className="kids-button play-guide-home-book" data-dev-only={next.devOnly || undefined} onClick={() => setOpen(next)}>
      {next.pages[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={next.pages[0].image} alt="" />}
      <span><BookOpen size={28} aria-hidden /> <b lang="en">{next.title}</b></span>
    </button>}
    {mail.length > 0 && <ul className="play-guide-mail" aria-label="우편">
      {mail.map(item => <li key={`${item.bookId}-${item.readAt}`}><PlayGuideMailCard title={item.title} en={item.en} pipKo={item.pipKo} done={item.done} reply={item.reply ?? null}
        onDidIt={() => { setMail(list => list.map(m => m === item ? { ...m, done: true } : m)); void actions.linkDone(item.bookId, item.readAt).catch(() => undefined) }} /></li>)}
    </ul>}
    {open && <GuideBookFlow book={open} childId={childId} actions={actions} onClose={() => { setOpen(null); refresh() }} />}
  </section>
}
