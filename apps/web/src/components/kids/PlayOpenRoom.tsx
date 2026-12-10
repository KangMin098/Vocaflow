// apps/web/src/components/kids/PlayOpenRoom.tsx
'use client'
// 열린 놀이 방(설계 A2): 끝낸 유닛에서 배운 낱말의 소품만 방에 놓는다. 놓인 소품을 누르면 그 낱말을 소리로 말한다.
// 점수·정답이 없는 쉬는 놀이이고 숙달에는 넣지 않는다. 자유 놀이 시간(canFree) 안의 놀이터에서만 열린다.
import { useState } from 'react'
import { Eraser } from 'lucide-react'
import type { KidsUnit, KidsWord } from './contracts'
import { KidsFigure as Figure } from './KidsFigure'

export const ROOM_MAX_PROPS = 8

/** 끝낸 유닛의 낱말만(중복 없이). 배우지 않은 낱말은 놓을 수 없다. */
export function roomWords(words: readonly KidsWord[], units: readonly KidsUnit[] | undefined, completedUnitIds: readonly string[]): KidsWord[] {
  const learned = new Set((units ?? []).filter(unit => completedUnitIds.includes(unit.id)).flatMap(unit => unit.wordIds))
  return [...new Map(words.filter(word => learned.has(word.word)).map(word => [word.word, word])).values()]
}

export function PlayOpenRoom({ words, play }: { words: readonly KidsWord[]; play: (src: string) => void }) {
  const [placed, setPlaced] = useState<{ id: number; word: KidsWord }[]>([])
  const [nextId, setNextId] = useState(0)
  if (!words.length) return <p className="play-space-empty break-keep" role="status">유닛을 끝내면 배운 낱말 소품이 생겨요.</p>
  function place(word: KidsWord) {
    play(word.audio)
    if (placed.length >= ROOM_MAX_PROPS) return
    setPlaced(list => [...list, { id: nextId, word }]); setNextId(id => id + 1)
  }
  return <div className="play-open-room">
    <div className="play-open-room-floor" role="group" aria-label={`방에 놓인 소품 ${placed.length}개`}>
      {placed.map((item, index) => <button key={item.id} type="button" className="kids-button play-open-room-prop" data-slot={index} aria-label={`${item.word.ko} 소리 듣기`} onClick={() => play(item.word.audio)}><Figure word={item.word} size={96} /></button>)}
      {placed.length > 0 && <button type="button" className="kids-button play-open-room-clear" aria-label="소품 모두 치우기" onClick={() => setPlaced([])}><Eraser aria-hidden /></button>}
    </div>
    <div className="play-open-room-tray" role="group" aria-label="배운 낱말 소품">
      {words.map(word => <button key={word.word} type="button" className="kids-button" disabled={placed.length >= ROOM_MAX_PROPS} aria-label={`${word.ko} 방에 놓기`} onClick={() => place(word)}><Figure word={word} size={72} /></button>)}
    </div>
  </div>
}
