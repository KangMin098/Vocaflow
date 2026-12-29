// apps/web/src/components/kids/papercut/PaperTodayReader.tsx
// 오늘의 책 — 종이 책(PaperBook) 모습의 문장별 낭독. 쪽을 펼치면 그 쪽 문장을 차례로 한 클립씩 이어 읽고, 읽는 문장의 낱말에 불이 켜진다.
// 클립 고르기는 GuideBookReader 와 같다: 처음 듣기(이어 읽기) = story, 없으면 clear · 눌러 다시 듣기 = clear(없으면 story).
// 문장 중 하나라도 소리가 없으면 끊긴 문장을 이어 붙이지 않고 쪽 소리(page.audio)로 대신한다. 문장 낭독이 없는 쪽도 쪽 소리 하나.
// 쪽을 옮기거나 화면을 떠나면 소리를 멈추고, 앞 쪽에서 늦게 도착한 onEnd 는 표(ticket)로 버린다.
// 들으며 읽기(계약 판 14 §35 · 20차): pressWords 가 오면 그 낱말만 눌러 듣는 단추 — 낱말 클립 word/<w>@<bookId> 가 있으면 그 소리,
// 없으면 그 문장 clear 클립. 누른 낱말에만 불이 켜지고 이어 읽기 중이면 앞 소리를 끊는다(같은 ticket). 누름은 도움 기록일 뿐 채점에 넣지 않는다.
'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RereadBook } from '@/lib/play-content/book-reads'
import { pressTokens } from '@/lib/play-content/listen-read'
import { wordClipSrc } from '@/lib/play-content/voice'
import { track } from '@/lib/analytics/client'
import { todayReaderBook } from '../guide/TodayBookReader'
import { useBookAudio } from '../guide/useBookAudio'
import { Next } from '../activities/Next'
import type { GuideBook } from '../guide/guide-types'
import { PaperBook, type PaperBookSentence } from './PaperBook'

interface ReaderLine { text: string; story: string | null; clear: string | null }
/** index = 문장(-1 = 쪽 전체). token 이 있으면 그 문장의 그 낱말 하나에만 불(낱말 누름). */
interface Clip { url: string; index: number; token?: number }

export interface PaperTodayReaderProps {
  book: RereadBook
  childId: string | null
  startPage?: number
  /** 쪽을 펼칠 때마다(첫 쪽 포함) 알린다 */
  onPage?: (page: number) => void
  /** 마지막 쪽의 「질문으로」 */
  onFinish: () => void
  /** 들으며 읽기: 눌러 들을 모르는 낱말(원형) — 정답이 아니다. 없으면 문장 단추만. */
  pressWords?: readonly string[]
}

type ReaderPage = GuideBook['pages'][number]

/** 쪽의 문장들. 문장 낭독이 없으면 쪽 글 전체가 한 문장(쪽 소리). */
function readerLines(page: ReaderPage | undefined): ReaderLine[] {
  if (!page) return []
  if (page.voice?.length) return page.voice.map(v => ({ text: v.text, story: v.story?.url || null, clear: v.clear?.url || null }))
  const text = (page.text ?? '').trim()
  if (!text && !page.audio) return []
  return [{ text, story: page.audio || null, clear: page.audio || null }]
}

/** 처음부터 이어 듣기: 모든 문장에 소리가 있을 때만 문장별, 아니면 쪽 소리 하나(index -1). */
function pageClips(page: ReaderPage | undefined, lines: readonly ReaderLine[]): Clip[] {
  const items = lines.flatMap((line, index) => {
    const url = line.story ?? line.clear
    return url ? [{ url, index }] : []
  })
  if (items.length === lines.length && items.length > 0) return items
  return page?.audio ? [{ url: page.audio, index: -1 }] : []
}

/** 단추 이름에 쓸 겉 낱말 — 앞뒤 문장부호만 뗀다. */
const bareWord = (text: string) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || text

export function PaperTodayReader({ book, childId, startPage, onPage, onFinish, pressWords }: PaperTodayReaderProps) {
  const reader = useMemo(() => todayReaderBook(book), [book])
  const audio = useBookAudio(reader, childId ?? '')
  const pageCount = reader.pages.length
  const [page, setPage] = useState(() => Math.min(Math.max(0, Math.floor(startPage ?? 0)), Math.max(0, pageCount - 1)))
  // 지금 읽는 문장(-1 = 쪽 소리 전체), 읽지 않으면 null
  const [at, setAt] = useState<number | null>(null)
  // 눌러 듣는 낱말(문장 · 낱말 자리) — 그 낱말에만 불
  const [litWord, setLitWord] = useState<{ line: number; token: number } | null>(null)
  const ticket = useRef(0)
  const audioRef = useRef(audio)
  audioRef.current = audio
  const callbacks = useRef({ onPage, onFinish })
  callbacks.current = { onPage, onFinish }
  const announced = useRef<number | null>(null)

  const current: ReaderPage | undefined = reader.pages[page]
  const lines = useMemo(() => readerLines(current), [current])

  const run = useCallback((items: readonly Clip[]) => {
    const id = ++ticket.current
    audioRef.current.stop()
    function step(i: number) {
      if (id !== ticket.current) return
      const item = items[i]
      if (!item) { setAt(null); setLitWord(null); return }
      setAt(item.token === undefined ? item.index : null)
      setLitWord(item.token === undefined ? null : { line: item.index, token: item.token })
      audioRef.current.play(item.url, { onEnd(ok) {
        if (id !== ticket.current) return
        if (!ok) { setAt(null); setLitWord(null); return }
        step(i + 1)
      } })
    }
    step(0)
  }, [])

  // 쪽을 펼치면: 알리고 → 첫 문장부터 이어 읽기. 쪽을 옮기거나 떠나면 멈추고 늦은 onEnd 를 버린다.
  useEffect(() => {
    if (announced.current !== page) { announced.current = page; callbacks.current.onPage?.(page) }
    run(pageClips(current, lines))
    const session = ticket
    return () => { session.current++; audioRef.current.stop() }
  }, [page, current, lines, run])

  const last = page >= pageCount - 1
  function turn(next: number) {
    ticket.current++
    audioRef.current.stop()
    setAt(null)
    setLitWord(null)
    setPage(next)
  }
  function forward() {
    if (last) { ticket.current++; audioRef.current.stop(); setAt(null); setLitWord(null); callbacks.current.onFinish(); return }
    turn(page + 1)
  }

  const sentences: PaperBookSentence[] = lines.map((line, index) => {
    const active = at === index || at === -1
    const replay = line.clear ?? line.story
    return {
      tokens: pressTokens(line.text, pressWords ?? []).map(({ text, press }, token) => {
        const lit = active || (litWord?.line === index && litWord.token === token)
        if (!press) return { text, lit }
        return {
          text, lit, pressLabel: `${bareWord(text)} 들어 보기`,
          press: () => {
            const url = wordClipSrc(`word/${press}@${book.id}`) ?? line.clear ?? line.story
            track({ name: 'kids_action', props: { action: 'read_aloud_replay', activity: 'listen-read' } })
            if (url) run([{ url, index, token }])
          },
        }
      }),
      label: `${line.text} 다시 듣기`,
      active,
      onPress: () => { if (replay) run([{ url: replay, index }]) },
    }
  })

  return <PaperBook image={current?.image ?? ''} imageAlt={current?.imageAlt ?? ''} page={page} pageCount={pageCount}
    spots={[]} showWordArt={false} tokens={[]} sentences={sentences} narrating={at !== null || litWord !== null} credit={null}
    canBack={page > 0} onBack={() => { if (page > 0) turn(page - 1) }}
    onReadAloud={() => run(pageClips(current, lines))}
    next={<Next onClick={forward} label={last ? '질문으로' : '다음 쪽'} />}
    status={<p className="pc-sr break-keep" role="status" aria-live="polite">{`${pageCount}쪽 중 ${page + 1}쪽`}</p>} />
}
