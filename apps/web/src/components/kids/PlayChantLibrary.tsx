// apps/web/src/components/kids/PlayChantLibrary.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Disc3, Music2 } from 'lucide-react'
import type { PlayChantUnit } from '@/lib/play-content/chants'
import { chantLine } from '@/lib/play-content/chant-lines'
import type { KidsWord } from './contracts'
import { activeToken, lineTokens } from './activities/readAlong'
import { KidsFigure } from './KidsFigure'
import { KidsActivityView } from './Activities'
import { track } from '@/lib/analytics/client'
import './play-chant-library.css'

const guide = '/kids/media/expansion/space-chant.wav'
/** A shelf of word rhythm games, never authored songs or mastery evidence. */
/** 챈트 가사 함께 부르기: 구운 소리를 재생하는 동안 부르는 낱말을 밝힌다(놀이 노출 — 기록·숙달 없음). */
export function ChantSingAlong({ words, play, stop, playingAudio, audioPosition }: { words: readonly KidsWord[]; play: (src: string) => void; stop: () => void; playingAudio?: string | null; audioPosition?: () => number }) {
  const sung = chantLine(words.map(word => word.word))
  const [lit, setLit] = useState<number | null>(null)
  const singing = Boolean(sung && audioPosition && playingAudio === sung.audio)
  useEffect(() => {
    if (!singing || !sung || !audioPosition) { setLit(null); return }
    let frame = 0
    const tick = () => { setLit(activeToken(sung.line.cues, audioPosition())); frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [singing, sung, audioPosition])
  if (!sung) return null
  const tokens = lineTokens(sung.line.text)
  return <div className="play-chant-sing">
    <button type="button" className="kids-button play-chant-sing-button" aria-label="챈트 노래로 듣기" aria-pressed={singing} onClick={() => { stop(); play(sung.audio); track({ name: 'kids_action', props: { action: 'chant_sing', activity: 'chant' } }) }}><Music2 size={34} aria-hidden="true" /><span className="play-chant-button-label" aria-hidden="true">노래</span></button>
    <p className="kids-book-line play-chant-line" lang="en" data-reading={singing}>{tokens.map((token, index) => <span key={index} data-lit={singing && lit === index}>{token.text} </span>)}</p>
  </div>
}

export function PlayChantLibrary({ units, currentUnitId, play, stop, playingAudio, audioPosition }: { units: PlayChantUnit[]; currentUnitId?: string | null; play: (src: string) => void; stop: () => void; playingAudio?: string | null; audioPosition?: () => number }) {
  const initial = Math.max(0, units.findIndex(unit => unit.id === currentUnitId))
  const [selection, setSelection] = useState<string | null>(units[initial]?.id ?? null)
  const [part, setPart] = useState(0), [page, setPage] = useState(Math.floor(initial / 6))
  const [generation, setGeneration] = useState(0)
  const surface = useRef<HTMLElement>(null), focusAfterChange = useRef(false), lastUnit = useRef(selection)
  const sourceSignature = units.map(unit => `${unit.id}:${unit.groups.map(group => group.map(word => `${word.word}:${word.audio}`).join('|')).join(';')}`).join('/')
  const previousSource = useRef(sourceSignature)
  useEffect(() => {
    if (previousSource.current !== sourceSignature) { previousSource.current = sourceSignature; stop() }
  }, [sourceSignature, stop])
  const selected = units.find(unit => unit.id === selection)
  const group = selected?.groups[part]
  const pages = Math.ceil(units.length / 6)
  const visiblePage = Math.max(0, Math.min(page, pages - 1))
  useEffect(() => {
    if (!focusAfterChange.current) return
    focusAfterChange.current = false
    const target = selected ? surface.current?.querySelector<HTMLButtonElement>('.play-chant-beat') : Array.from(surface.current?.querySelectorAll<HTMLButtonElement>('.play-chant-record') ?? []).find(button => button.dataset.unit === lastUnit.current)
    target?.focus()
  }, [selection, part, generation, selected])
  function change(id: string | null, next = 0) {
    if (id) lastUnit.current = id
    focusAfterChange.current = true
    stop(); setSelection(id); setPart(next); setGeneration(value => value + 1)
    play(guide)
    track({ name: 'kids_action', props: { action: 'chant_select', activity: 'chant' } })
  }
  if (!units.length) return <div className="play-space-empty" role="status"><Music2 size={80} /><span className="kids-sr">안전한 유닛의 그림과 소리를 준비하고 있어요.</span></div>
  return <section ref={surface} className="play-chant-library" aria-label="유닛별 낱말 챈트">
    {selected && group ? <>
      <div className="play-chant-toolbar"><button className="kids-button" aria-label="다른 유닛 챈트 고르기" onClick={() => change(null)}><Disc3 size={38} aria-hidden="true" /><span className="play-chant-button-label" aria-hidden="true">다른 노래</span></button><div className="play-chant-parts" aria-label={`${selected.title}, ${selected.groups.length}묶음 중 ${part + 1}번째`}>{selected.groups.map((_, index) => <span key={index} data-active={index === part} />)}</div></div>
      <p className="play-chant-hint">그림을 누르거나 <Music2 size={22} aria-hidden="true" /> 단추로 박자에 맞춰 낱말을 들어요</p>
      <ChantSingAlong key={`sing:${selected.id}:${part}`} words={group} play={play} stop={stop} playingAudio={playingAudio} audioPosition={audioPosition} />
      <KidsActivityView key={`${selected.id}:${part}:${generation}:${group.map(word => `${word.word}:${word.audio}`).join('|')}`} activity={{ id: `free-chant-${selected.id}-${part}`, kind: 'chant', words: group, instruction: '박자 단추를 누르고 소리를 따라 말해요.', instructionAudio: guide }} play={play} stopAudio={stop} onComplete={() => change(part + 1 < selected.groups.length ? selected.id : null, part + 1 < selected.groups.length ? part + 1 : 0)} />
      <div className="play-chant-navigation"><button className="kids-button" aria-label="이전 낱말 묶음" disabled={part === 0} onClick={() => change(selected.id, part - 1)}><ArrowLeft size={34} /></button><button className="kids-button" aria-label="다음 낱말 묶음" disabled={part === selected.groups.length - 1} onClick={() => change(selected.id, part + 1)}><ArrowRight size={34} /></button></div>
    </> : <>
      <div className="play-chant-records" role="group" aria-label="그림으로 고르는 유닛 챈트">{units.slice(visiblePage * 6, visiblePage * 6 + 6).map(unit => <button key={unit.id} data-unit={unit.id} className="play-chant-record" aria-label={`${unit.title} 챈트 듣기`} onClick={() => change(unit.id)}><span className="play-chant-disc" aria-hidden="true"><KidsFigure word={unit.groups[0][0]} size={86} /><Music2 size={30} /></span><span className="play-chant-record-pictures" aria-hidden="true">{unit.groups[0].slice(1, 3).map(word => <KidsFigure key={word.word} word={word} size={52} />)}</span></button>)}</div>
      <div className="play-chant-navigation"><button className="kids-button" aria-label="이전 챈트 선반" disabled={visiblePage === 0} onClick={() => { stop(); setPage(visiblePage - 1) }}><ArrowLeft size={34} /></button><span className="play-chant-parts" aria-label={`${pages}개 선반 중 ${visiblePage + 1}번째`}>{Array.from({ length: pages }, (_, index) => <span key={index} data-active={index === visiblePage} />)}</span><button className="kids-button" aria-label="다음 챈트 선반" disabled={visiblePage >= pages - 1} onClick={() => { stop(); setPage(visiblePage + 1) }}><ArrowRight size={34} /></button></div>
    </>}
  </section>
}
