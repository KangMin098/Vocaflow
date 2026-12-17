// apps/web/src/components/kids/guide/StemEvidence.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, Square, Volume2 } from 'lucide-react'
import type { GuideBook, PlayClip } from './guide-types'
import { useReaderSettings } from './ReaderSettings'

type Page = GuideBook['pages'][number]

function lines(page: Page) {
  const clean = (value: string) => value.trim().replace(/\s+/g, ' ')
  if (page.voice?.length && clean(page.voice.map(v => v.text).join(' ')) === clean(page.text)) {
    return page.voice.map(v => ({ text: v.text, audio: v.clear?.url ?? null }))
  }
  return [{ text: page.text, audio: page.voice?.length ? null : page.audio }]
}

/** 제출 뒤에만 보여 주는 근거. 듣기는 응답이나 읽기 기록을 만들지 않는다. */
export function StemEvidence({ book, pages, play, stop, childId, onOpen }: {
  book: GuideBook; pages: number[]; play: PlayClip; stop: () => void; childId: string; onOpen?: (page: number) => void
}) {
  const { prefs } = useReaderSettings(childId)
  const [active, setActive] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const ticket = useRef(0)
  useEffect(() => {
    const session = ticket
    const hide = () => {
      if (document.visibilityState === 'hidden') {
        session.current++
        stop()
        setActive(null)
      }
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      session.current++
      stop()
    }
  }, [stop])
  function listen(id: string, src: string) {
    const current = ++ticket.current
    stop()
    setFailed(false)
    if (active === id) { setActive(null); return }
    setActive(id)
    play(src, { rate: prefs.speed, onEnd: ok => {
      if (current !== ticket.current) return
      setActive(null)
      setFailed(!ok)
    } })
  }
  return <>
    <div className="stem-evidence" data-spaced={prefs.spaced || undefined}>{pages.map(n => {
      const page = book.pages[n - 1]
      if (!page) return null
      return <figure key={n} data-speaking={active?.startsWith(n + '-') || undefined}>
        <img src={page.image} alt={page.imageAlt} />
        <figcaption style={{ fontSize: `${prefs.size}em` }}>
          {onOpen ? <button type="button" className="stem-open-page" onClick={() => {
            ticket.current++
            setActive(null)
            setFailed(false)
            onOpen(n)
          }}><BookOpen aria-hidden /> {n}쪽 펼치기</button> : <b>{n}쪽</b>}
          {lines(page).map(({ text, audio }, i) => {
            const id = n + '-' + i
            const selected = active === id
            return audio ? <button type="button" key={id} className="stem-line" aria-pressed={selected}
              onClick={() => listen(id, audio)}>
              {selected ? <Square size={24} aria-hidden /> : <Volume2 size={24} aria-hidden />}
              <span className="kids-sr">{n}쪽 {i + 1}번째 {selected ? '멈추기' : '듣기'} </span>
              <span lang="en">{text}</span>
            </button> : <div className="stem-line" key={id}>
              <BookOpen size={24} aria-hidden /><span className="kids-sr">글로 읽기 </span><span lang="en">{text}</span>
            </div>
          })}
        </figcaption>
      </figure>
    })}</div>
    {failed && <p role="status">소리를 불러오지 못했어. 그림과 글에서 단서를 찾아보자.</p>}
  </>
}
