// apps/web/src/components/kids/PlayGiftShelf.tsx
'use client'
import { useEffect, useState } from 'react'
import { Gift } from 'lucide-react'
import { readGiftWords } from '@/lib/play-content/gift'
import { PLAY_WORDS, withArt } from '@/lib/play-content/words'
import { KidsFigure } from './KidsFigure'

/** 스티커북 아래 선물 카드 모음: 놀이 끝에 연 낱말 카드를 모아 보고 눌러 다시 듣는다(이 기기만 · 기록·숙달 아님). */
export function PlayGiftShelf({ play }: { play: (src: string) => void }) {
  const [words, setWords] = useState<string[]>([])
  useEffect(() => { setWords(readGiftWords()) }, [])
  const cards = words.flatMap(word => PLAY_WORDS[word] ? [PLAY_WORDS[word]] : [])
  return <section className="play-gift-shelf" aria-label={`선물 카드 모음 ${cards.length}장`}>
    <h3 className="play-gift-shelf-title break-keep"><Gift size={26} aria-hidden="true" />선물 카드 <b>{cards.length}</b>장</h3>
    {cards.length ? <div className="play-gift-shelf-cards">{cards.map(word => <button key={word.word} className="play-gift-shelf-card" aria-label={`${word.ko} 듣기`} onClick={() => play(word.audio)}><KidsFigure word={withArt(word)} size={72} /><span lang="en">{word.word}</span></button>)}</div>
      : <p className="play-gift-shelf-empty break-keep">놀이를 끝내고 선물 상자를 열면 여기에 모여요</p>}
  </section>
}
