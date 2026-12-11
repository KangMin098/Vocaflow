// apps/web/src/components/kids/PlayDuoGame.tsx
'use client'
// 둘이 함께(설계 T4): 패드를 가운데 두고 마주 앉아 같은 소리를 듣고 각자 그림을 고른다. 위쪽 판은 180° 돌려 맞은편 사람이 본다.
// 경쟁 점수 없음 — 둘 다 맞히면 함께 별 하나(협동). 형제·보호자와 듣기·낱말 말하기를 나누는 놀이이고 숙달에는 넣지 않는다.
import { useEffect, useState } from 'react'
import { Ear, Mic, Star } from 'lucide-react'
import type { KidsWord } from './contracts'
import { KidsFigure as Figure } from './KidsFigure'
import { sfx } from '@/lib/play-content/sfx'

export const DUO_ROUNDS = 5

/** 판마다 목표 1 + 보기 3(목표 포함). 두 사람의 보기 순서는 다르게(옆을 베끼지 않게). */
export function duoRounds(words: readonly KidsWord[], rounds = DUO_ROUNDS): { target: KidsWord; top: KidsWord[]; bottom: KidsWord[] }[] {
  const pool = [...new Map(words.map(word => [word.word, word])).values()]
  if (pool.length < 3) return []
  return Array.from({ length: Math.min(rounds, pool.length) }, (_, index) => {
    const target = pool[index]
    const others = [pool[(index + 1) % pool.length], pool[(index + 2) % pool.length]]
    const choices = [target, ...others]
    return { target, top: [choices[1], choices[0], choices[2]], bottom: [choices[2], choices[1], choices[0]] }
  })
}

type Side = 'top' | 'bottom'
export const DUO_ROUND_CHOICES = [3, 5, 8] as const
export function PlayDuoGame({ words, play }: { words: readonly KidsWord[]; play: (src: string) => void }) {
  // 판 수 고르기(설계 7-4 F2): 처음엔 5판, 둘이 3·5·8 중 바꿀 수 있다(시작 전·끝난 뒤).
  const [size, setSize] = useState(DUO_ROUNDS)
  const rounds = duoRounds(words, size)
  const [round, setRound] = useState(0)
  const [right, setRight] = useState<Record<Side, boolean>>({ top: false, bottom: false })
  const [miss, setMiss] = useState<Record<Side, boolean>>({ top: false, bottom: false })
  const [stars, setStars] = useState(0)
  // 말하고 고르기(설계 7-4 K2): 위쪽 사람이 그림을 보고 영어로 말하고, 아래쪽 사람이 듣고 고른다. 소리는 저절로 나오지 않는다.
  const [mode, setMode] = useState<'listen' | 'speak'>('listen')
  const current = rounds[round]
  useEffect(() => { if (current && mode === 'listen') play(current.target.audio) }, [current, play, mode])
  useEffect(() => {
    if ((mode === 'listen' && !right.top) || !right.bottom) return
    sfx('star'); setStars(count => count + 1)
    const timer = setTimeout(() => { setRound(value => value + 1); setRight({ top: false, bottom: false }); setMiss({ top: false, bottom: false }) }, 900)
    return () => clearTimeout(timer)
  }, [right, mode])
  if (!rounds.length) return null
  const restart = () => { setRound(0); setStars(0); setRight({ top: false, bottom: false }); setMiss({ top: false, bottom: false }) }
  const modes = <div className="play-duo-sizes" role="group" aria-label="어떻게 놀까요"><button type="button" className="kids-button" aria-pressed={mode === 'listen'} aria-label="둘이 듣고 고르기" onClick={() => { setMode('listen'); restart() }}><Ear aria-hidden /><small aria-hidden="true">듣기</small></button><button type="button" className="kids-button" aria-pressed={mode === 'speak'} aria-label="한 사람이 말하고 고르기" onClick={() => { setMode('speak'); restart() }}><Mic aria-hidden /><small aria-hidden="true">말하기</small></button></div>
  const sizes = <>{modes}<div className="play-duo-sizes" role="group" aria-label="몇 판 할까요">{DUO_ROUND_CHOICES.map(count => <button key={count} type="button" className="kids-button" aria-pressed={size === count} aria-label={`${count}판 하기`} onClick={() => { setSize(count); restart() }}>{count}<small aria-hidden="true">판</small></button>)}</div></>
  if (!current) return <div className="play-duo-done" role="status"><Star size={72} fill="currentColor" aria-hidden /><p>둘이 함께 별 {stars}개! 서로 칭찬해 줘요.</p>{sizes}</div>
  function pick(side: Side, word: KidsWord) {
    if (right[side]) return
    if (word.word === current.target.word) { setRight(value => ({ ...value, [side]: true })); setMiss(value => ({ ...value, [side]: false })) }
    else { setMiss(value => ({ ...value, [side]: true })); sfx('again') }
  }
  const half = (side: Side) => <div className="play-duo-half" data-side={side} data-done={right[side] || undefined} role="group" aria-label={side === 'top' ? '맞은편 사람 판' : '내 판'}>
    <span className="play-duo-seat" aria-hidden="true">{side === 'top' ? '맞은편 친구 자리' : '내 자리'}</span>
    <div className="play-duo-choices">{current[side].map(word => <button key={word.word} type="button" className="kids-answer" disabled={right[side]} aria-label={`${word.ko} 고르기`} onClick={() => pick(side, word)}><Figure word={word} size={110} /></button>)}</div>
    <p className="play-duo-state" aria-live="polite">{right[side] ? (mode === 'speak' ? '맞혔어요!' : '맞혔어요! 친구를 기다려요') : miss[side] ? (mode === 'speak' ? '한 번 더 말해 달라고 해요' : '다시 들어 볼까요?') : ''}</p>
  </div>
  const speaker = <div className="play-duo-half play-duo-speaker" data-side="top" role="group" aria-label="말하는 사람 판">
    <Figure word={current.target} size={150} />
    <p className="play-duo-state">이 그림을 영어로 말해 주세요</p>
    <button type="button" className="kids-button" aria-label="말할 낱말 몰래 듣기" onClick={() => play(current.target.audio)}><Ear aria-hidden /></button>
  </div>
  return <div className="play-duo" data-mode={mode}>
    {mode === 'speak' ? speaker : half('top')}
    <div className="play-duo-middle">
      {mode === 'listen' && <button type="button" className="kids-button" aria-label="소리 다시 듣기" onClick={() => play(current.target.audio)}><Ear size={40} aria-hidden /></button>}
      {round === 0 && !right.top && !right.bottom && sizes}
      <span className="play-duo-score" aria-label={`함께 모은 별 ${stars}개`}><Star fill="currentColor" aria-hidden /> {stars} · {round + 1}/{rounds.length}<span className="play-duo-dots" aria-hidden="true">{rounds.map((_, index) => <i key={index} data-state={index < round ? "done" : index === round ? "now" : undefined} />)}</span></span>
    </div>
    {half('bottom')}
  </div>
}
