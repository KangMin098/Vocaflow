// apps/web/src/components/kids/activities/BookActivity.tsx
'use client'
import { flatArt } from '@/lib/play-content/flat-art'
import { reviewedStoryImage } from '@/lib/play-content/reviewed-story-art'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Ear, RotateCcw, Volume2 } from 'lucide-react'
import { KidsFigure as Figure } from '../KidsFigure'
import { Next } from './Next'
import type { KidsActivityProps as Props, OfKind } from './types'
import { activeToken, lineTokens } from './readAlong'
import { usePaperScreen } from '../papercut/screen-context'
import { useGameArtSwitch } from '../papercut/game-art/context'
import { sceneReady } from '../papercut/game-art/scenes'
import { PaperBook } from '../papercut/PaperBook'

export function BookActivity({ activity, play, stopAudio, onComplete, onBookBegin, onBookPage, playingAudio, audioPosition }: Props & { activity: OfKind<'book'> }) {
  const [page, setPage] = useState(0)
  // 종이 장면 + 게임 그림 스위치 + 책 화면 그림이 다 모였을 때만 종이 책 모습(PaperBook). 판정·저장 흐름은 아래 그대로 하나다.
  const paperScreen = usePaperScreen()
  const gameArt = useGameArtSwitch()
  const paperBook = paperScreen !== null && gameArt && sceneReady('book')
  const currentPage = useRef(0)
  const [activeWord, setActiveWord] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [ready, setReady] = useState(!onBookBegin)
  const confirmed = useRef(new Set<number>())
  const readId = useRef<string | null>(null)
  const begun = useRef<Promise<void> | null>(null)
  const generation = useRef(0)
  useEffect(() => () => { generation.current += 1; begun.current = null }, [])
  const callbacks = useRef({ onBookBegin, onBookPage })
  callbacks.current = { onBookBegin, onBookPage }
  const pageCount = activity.pages.length
  const begin = useCallback(() => {
    readId.current ??= crypto.randomUUID()
    const epoch = generation.current
    if (!begun.current) {
      const pending = (callbacks.current.onBookBegin?.(readId.current) ?? Promise.resolve()).then(position => {
      if (epoch !== generation.current) return
      if (!position) return
      if (typeof position.readId !== 'string' || !Number.isInteger(position.pageIndex) || position.pageIndex < 0 || position.pageIndex >= pageCount) throw new Error('Invalid book position')
      readId.current = position.readId
      currentPage.current = position.pageIndex
      for (let index = 0; index < position.pageIndex; index++) confirmed.current.add(index)
      setPage(position.pageIndex)
      }).catch(error => { if (begun.current === pending) begun.current = null; throw error })
      begun.current = pending
    }
    return begun.current
  }, [pageCount])
  useEffect(() => { const epoch = generation.current; if (callbacks.current.onBookBegin) void begin().then(() => { if (epoch === generation.current) setReady(true) }).catch(() => { if (epoch === generation.current) setSaveError(true) }) }, [begin])
  const current = activity.pages[page]
  // 따라 읽기: 이 쪽 낭독이 재생되는 동안 정렬 데이터의 시작 초를 따라 낱말을 비춘다.
  const [cueToken, setCueToken] = useState<number | null>(null)
  const narrating = Boolean(current.line && audioPosition && playingAudio === current.audio)
  useEffect(() => {
    if (!narrating || !current.line || !audioPosition) { setCueToken(null); return }
    const cues = current.line.cues
    let frame = 0
    const tick = () => { setCueToken(activeToken(cues, audioPosition())); frame = requestAnimationFrame(tick) }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [narrating, current, audioPosition])
  const tokens = current.line ? lineTokens(current.line.text) : []
  const litKey = narrating && cueToken !== null ? tokens[cueToken]?.key ?? null : null
  function turnPage(next: number) { stopAudio?.(); currentPage.current = next; setActiveWord(null); setPage(next) }
  const savingRef = useRef(false)
  async function forward() {
    if (savingRef.current) return
    const epoch = generation.current
    savingRef.current = true; setSaving(true); setSaveError(false)
    try {
      if (callbacks.current.onBookPage) {
        await begin()
        if (epoch !== generation.current) return
        setReady(true)
        const index = currentPage.current
        if (!confirmed.current.has(index)) { await callbacks.current.onBookPage(readId.current!, index); if (epoch !== generation.current) return; confirmed.current.add(index) }
      }
      if (currentPage.current < activity.pages.length - 1) turnPage(currentPage.current + 1)
      else { stopAudio?.(); await onComplete({ activityId: activity.id, kind: 'book', firstCorrect: null, assisted: false }) }
    } catch { if (epoch === generation.current) setSaveError(true) }
    finally { savingRef.current = false; if (epoch === generation.current) setSaving(false) }
  }
  if (paperBook) {
    return <PaperBook image={flatArt(reviewedStoryImage(current.image, page, current.line?.text ?? ''))} imageAlt={current.imageAlt} page={page} pageCount={pageCount}
      spots={current.hotspots.map((spot, index) => ({ x: spot.x, y: spot.y, word: current.words[spot.wordIndex], active: activeWord === index || (litKey !== null && current.words[spot.wordIndex].word.toLowerCase() === litKey), onPress: () => { setActiveWord(index); play(current.words[spot.wordIndex].audio) } }))}
      showWordArt={Boolean(current.wordArt)} tokens={tokens.map((token, index) => ({ text: token.text, lit: narrating && cueToken === index }))} narrating={narrating}
      credit={activity.credit && page === pageCount - 1 ? <p className="pb-credit" lang="en" role="note" aria-label="책 출처">{activity.credit.text} <span>({activity.credit.license})</span></p> : null}
      canBack={page > 0 && !saving && ready} onBack={() => { if (!savingRef.current && ready) turnPage(currentPage.current - 1) }}
      onReadAloud={() => { setActiveWord(null); play(current.audio) }}
      next={<Next onClick={forward} label={saveError ? '다시 시도' : '다음 장면'} />}
      status={saveError ? <p className="pc-sr" role="alert">책 위치를 저장하지 못했어요. 다음 발자국으로 다시 시도해요.</p> : null} />
  }
  return <div className="kids-book-scene kids-activity-board" data-book-ready={ready}>
    <div className="kids-book-frame"><div className="kids-book-picture" data-page={page}>
      {/* Authored local illustrations keep their intrinsic ratio. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={flatArt(reviewedStoryImage(current.image, page, current.line?.text ?? ''))} alt={current.imageAlt} />
      {current.hotspots.map((spot, index) => <button key={index} className={`kids-book-hotspot ${current.wordArt ? 'kids-book-word-card' : ''}`} data-active={activeWord === index || (litKey !== null && current.words[spot.wordIndex].word.toLowerCase() === litKey)} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} onClick={() => { setActiveWord(index); play(current.words[spot.wordIndex].audio) }} aria-label={`${current.words[spot.wordIndex].word} 듣기`}>{current.wordArt && <Figure word={current.words[spot.wordIndex]} size={128} />}<Volume2 size={34} aria-hidden="true" /></button>)}
    </div></div>
    {current.line && <p className="kids-book-line" lang="en" data-reading={narrating}>{tokens.map((token, index) => <span key={index} data-lit={narrating && cueToken === index}>{token.text} </span>)}</p>}
    {activity.credit && page === pageCount - 1 && <p className="kids-book-credit" lang="en" role="note" aria-label="책 출처">{activity.credit.text} <span>({activity.credit.license})</span></p>}
    <div className="kids-tools"><button className="kids-button" disabled={page === 0 || saving || !ready} aria-label="앞 장면" onClick={() => { if (!savingRef.current && ready) turnPage(currentPage.current - 1) }}><ArrowRight className="kids-back-arrow" size={36} /></button><button className="kids-button" aria-label="이 장면 읽어 주기" onClick={() => { setActiveWord(null); play(current.audio) }}><Ear size={36} /></button><span className="kids-page-dots" aria-label={`${activity.pages.length}장 중 ${page + 1}장`}>{activity.pages.map((_, index) => <i key={index} data-active={index === page} />)}</span>
      <span aria-busy={saving}><Next onClick={forward} icon={saveError ? <RotateCcw size={44} /> : <ArrowRight size={44} />} /></span>
    </div>
    {saveError && <p className="kids-sr" role="alert">책 위치를 저장하지 못했어요. 다음 화살표로 다시 시도해요.</p>}
  </div>
}

