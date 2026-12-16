// apps/web/src/components/kids/guide/GuideHomeShelf.tsx
'use client'
// 홈: 이끎이 붙은 오늘의 책 입구 + 우편 자리의 잇기 카드(「해 봤어요」). 이끎 책이 없으면 아무것도 그리지 않는다.
import { useCallback, useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'
import { GuideBookFlow, type GuideFlowActions } from './GuideBookFlow'
import { PlayGuideMailCard } from './PlayGuideMailCard'
import type { GuideBook } from './guide-types'
import { verifyAndKeep } from '@/lib/play-device/book-store'
import { voiceHashIndex } from '@/lib/play-content/voice'
import { guideBookClips, upcomingGuideBooks } from './guide-clips'
import { flushOutbox } from '@/lib/play-content/guide-outbox'

/** 보낼 함 한 건이 응답 없이 멈추면 뒤가 영영 막힌다 — 10초를 넘기면 실패로 셈한다 */
const withTimeout = <T,>(work: Promise<T>, ms = 10000) => Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))])
import './guide.css'
import './guide-flow.css'

export interface GuideMailView { bookId: string; readAt: string; title: string; en: string; pipKo: string; done: boolean; reply?: string | null }
export interface GuideHomeActions extends GuideFlowActions {
  books: () => Promise<GuideBook[]>
  mail: () => Promise<GuideMailView[]>
  linkDone: (bookId: string, readAt: string) => Promise<unknown>
}

/** 아직 끝내지 않은 첫 이끎 책(우편에 카드가 있는 책은 읽은 책) */
/** 홈 우편 자리에 보이는 카드 수 — 읽은 책 판정은 받은 목록 전부로 한다 */
export const GUIDE_MAIL_SHOWN = 7

export function nextGuideBook(books: readonly GuideBook[], mail: readonly GuideMailView[]): GuideBook | null {
  const read = new Set(mail.map(item => item.bookId))
  return books.find(book => book.guide && !read.has(book.id)) ?? null
}

export function GuideHomeShelf({ childId, actions }: { childId: string; actions: GuideHomeActions }) {
  const [books, setBooks] = useState<GuideBook[]>([])
  const [mail, setMail] = useState<GuideMailView[]>([])
  const [open, setOpen] = useState<GuideBook | null>(null)
  const refresh = useCallback(() => {
    // 기기 보낼 함(오프라인에서 못 보낸 기록)을 먼저 차례대로 보낸 뒤 우편을 읽는다 — 그래야 그 책의 잇기 카드가 바로 보인다.
    const flush = (() => { try { return flushOutbox(localStorage, childId, item => withTimeout(item.kind === 'check' ? actions.check(item.bookId, item.readAt, item.response, item.assisted) : item.kind === 'dictation' ? (actions.dictation ? actions.dictation(item.bookId, item.readAt, item.dictation, item.response, item.replays) : Promise.resolve(null)) : actions.save(item.bookId, item.readAt, item.patch as Parameters<GuideHomeActions['save']>[2]))) } catch { return Promise.resolve(null) } })()
    void flush.catch(() => null).then(() => Promise.all([actions.books(), actions.mail()])).then(([b, m]) => { setBooks(b); setMail(m) }).catch(() => undefined)
  }, [actions, childId])
  useEffect(() => {
    refresh()
    window.addEventListener('online', refresh)
    return () => window.removeEventListener('online', refresh)
  }, [refresh])
  // B5 내일 책: 오늘 책과 그다음 책의 클립을 받아 해시 대조한 바이트만 기기에 보관한다(연결이 있을 때만 · 이미 보관한 책은 건너뜀).
  useEffect(() => {
    if (typeof caches === 'undefined' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return
    const read = new Set(mail.map(item => item.bookId))
    const hashIndex = voiceHashIndex()
    const verify = { fetch: (src: string) => fetch(src, { credentials: 'omit' }), toUrl: () => '' }
    for (const book of upcomingGuideBooks(books, read)) void verifyAndKeep(book.id, guideBookClips(book), hashIndex, verify, { skipIfStored: true }).catch(() => undefined)
  }, [books, mail])
  const next = nextGuideBook(books, mail)
  if (!next && !mail.length) return null
  return <section className="play-guide-home" aria-label="오늘의 책과 우편">
    {next && <button type="button" className="kids-button play-guide-home-book" data-dev-only={next.devOnly || undefined} onClick={() => setOpen(next)}>
      {next.pages[0] && /* eslint-disable-next-line @next/next/no-img-element */ <img src={next.pages[0].image} alt="" />}
      <span><BookOpen size={28} aria-hidden /> <b lang="en">{next.title}</b></span>
    </button>}
    {mail.length > 0 && <ul className="play-guide-mail" aria-label="우편">
      {mail.slice(0, GUIDE_MAIL_SHOWN).map(item => <li key={`${item.bookId}-${item.readAt}`}><PlayGuideMailCard title={item.title} en={item.en} pipKo={item.pipKo} done={item.done} reply={item.reply ?? null}
        onDidIt={() => { setMail(list => list.map(m => m === item ? { ...m, done: true } : m)); void actions.linkDone(item.bookId, item.readAt).catch(() => undefined) }} /></li>)}
    </ul>}
    {open && <GuideBookFlow book={open} childId={childId} actions={actions} onClose={() => { setOpen(null); refresh() }} />}
  </section>
}
