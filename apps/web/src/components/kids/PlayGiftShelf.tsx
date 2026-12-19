// apps/web/src/components/kids/PlayGiftShelf.tsx
'use client'
import { useEffect, useState } from 'react'
import { Gift, Music } from 'lucide-react'
import { readGiftWords } from '@/lib/play-content/gift'
import { PLAY_WORDS, withArt } from '@/lib/play-content/words'
import { KidsFigure } from './KidsFigure'

/** 모은 장수로 정해지는 선반 단계(장식 — 기록·숙달 아님). */
export function shelfTier(count: number): 'gold' | 'silver' | null {
  return count >= 10 ? 'gold' : count >= 5 ? 'silver' : null
}
const TIER_LABEL = { gold: 'Gold shelf', silver: 'Silver shelf' } as const

/** 스티커북 아래 선물 카드 모음: 놀이 끝에 연 낱말 카드를 모아 보고 눌러 다시 듣는다(이 기기만 · 기록·숙달 아님). */
export function PlayGiftShelf({ play }: { play: (src: string) => void }) {
  const [words, setWords] = useState<string[]>([])
  const [playing, setPlaying] = useState<string | null>(null)
  useEffect(() => { setWords(readGiftWords()) }, [])
  // 새로 받은 카드가 맨 앞에 온다.
  const cards = words.flatMap(word => PLAY_WORDS[word] ? [PLAY_WORDS[word]] : []).reverse()
  const tier = shelfTier(cards.length)
  const next = cards.length < 5 ? 5 : cards.length < 10 ? 10 : null
  return <section className="play-gift-shelf" data-tier={tier ?? undefined} aria-label={`선물 카드 모음 ${cards.length}장`}>
    <h3 className="play-gift-shelf-title break-keep" lang="en"><Gift size={26} aria-hidden="true" />Gift cards{cards.length > 0 ? <> <b key={cards.length}>{cards.length}</b></> : ''}{tier && <span className="play-gift-shelf-tier">{TIER_LABEL[tier]}</span>}</h3>
    {next !== null && cards.length > 0 && <p className="play-gift-shelf-goal break-keep" lang="en">{next - cards.length} more → {next === 5 ? 'Silver' : 'Gold'} shelf!<span className="play-gift-shelf-meter" aria-hidden="true"><i style={{ width: `${(cards.length / next) * 100}%` }} /></span></p>}
    {cards.length ? <div className="play-gift-shelf-cards">{cards.map((word, at) => <button key={word.word} className="play-gift-shelf-card" data-new={at === 0 ? 'true' : undefined} data-playing={playing === word.word ? 'true' : undefined} style={{ animationDelay: `${Math.min(at, 8) * 60}ms` }} aria-label={`${word.ko} 듣기`} onClick={() => { setPlaying(word.word); play(word.audio); window.setTimeout(() => setPlaying(current => current === word.word ? null : current), 650) }}>{at === 0 && <span className="play-gift-shelf-new" aria-hidden="true">NEW</span>}{playing === word.word && <Music className="play-gift-shelf-note" size={22} aria-hidden="true" />}<KidsFigure word={withArt(word)} size={72} /><span lang="en">{word.word}</span></button>)}</div>
      : <><div className="play-gift-shelf-ghosts" aria-hidden="true">{[0, 1, 2, 3, 4].map(i => <span key={i} className="play-gift-shelf-ghost"><Gift size={30} /></span>)}</div>
        <p className="play-gift-shelf-empty break-keep" lang="en">Open gift boxes after games. Collect 5 for a silver shelf!</p></>}
  </section>
}
