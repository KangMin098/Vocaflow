// apps/web/src/components/kids/PlayMuseum.tsx
'use client'
// 낱말 박물관: 기억한 낱말로만 채워지는 전시실. 처음 보는 칸은 조명이 비추며 드러난다. 성장에 산입하지 않는다.
import { Award, Landmark, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { buildMuseum, completedHalls, hallSeenId, markSeen, museumSeenKey, newlyCompleted, newlyFilled, parseSeen, type MuseumHallId, type MuseumSlot } from '@/lib/play-content/museum'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { KidsFigure } from './KidsFigure'
import { sfx } from '@/lib/play-content/sfx'
import { useKidsAudio } from './useKidsAudio'
import './play-museum.css'

function readSeen(childId: string): string[] {
  try { return parseSeen(window.localStorage.getItem(museumSeenKey(childId))) } catch { return [] }
}
function writeSeen(childId: string, seen: string[]) {
  try { window.localStorage.setItem(museumSeenKey(childId), JSON.stringify(seen)) } catch { /* 저장 불가: 다음에 다시 비춘다 */ }
}

/** 진열장 하나: 채운 칸은 낱말 그림·뜻·듣기 단추, 빈 칸은 그 낱말의 실루엣만 보인다. */
function ExhibitCase({ slot, fresh, delay, onListen }: { slot: MuseumSlot; fresh: boolean; delay?: CSSProperties; onListen: (src: string) => void }) {
  const known = PLAY_WORDS[slot.word]
  return <li className="play-museum-case" data-filled={slot.filled || undefined} data-reveal={fresh || undefined} style={delay}>
    {fresh && <span className="play-museum-spot" aria-hidden="true" style={delay} />}
    <span className="play-museum-case-art" aria-hidden="true">
      {known ? <KidsFigure word={known} size={72} /> : <span className="play-museum-letter">{slot.word[0].toUpperCase()}</span>}
    </span>
    {slot.filled
      ? <>
        <span className="play-museum-label">{slot.word}</span>
        {known?.ko && <span className="play-museum-ko break-keep">{known.ko}</span>}
        {known?.audio && <button type="button" className="play-museum-listen" aria-label={`${slot.word} 듣기`} onClick={() => onListen(known.audio)}><Volume2 size={20} aria-hidden="true" /></button>}
      </>
      : <span className="play-museum-label play-museum-label-empty break-keep">빈 진열장</span>}
  </li>
}

/** 전시 카드: 오늘 새로 기증한 낱말 */
function ExhibitCard({ slot, index }: { slot: MuseumSlot; index: number }) {
  const known = PLAY_WORDS[slot.word]
  return <li className="play-museum-exhibit" style={{ animationDelay: `${index * 140}ms` }}>
    <span className="play-museum-exhibit-art">
      {known ? <KidsFigure word={known} size={56} /> : <span className="play-museum-letter" aria-hidden="true">{slot.word[0].toUpperCase()}</span>}
    </span>
    <span className="play-museum-exhibit-word">{slot.word}</span>
    {known?.ko && <span className="play-museum-exhibit-ko break-keep">{known.ko}</span>}
  </li>
}

/** knownWords: 실제 기억 기록의 낱말 목록이 있을 때만 넘긴다. 없으면 기억한 낱말 수로 채운다. */
export function PlayMuseum({ growth, childId, knownWords = null }: { growth: PlayGrowth; childId?: string; knownWords?: readonly string[] | null }) {
  const museum = useMemo(() => buildMuseum(growth, knownWords), [growth, knownWords])
  const [hall, setHall] = useState<MuseumHallId>('animal')
  const [reveal, setReveal] = useState<string[]>([])
  const [ceremony, setCeremony] = useState<MuseumHallId[]>([])
  const audio = useKidsAudio()
  useEffect(() => {
    if (!childId) return
    const seen = readSeen(childId)
    const fresh = newlyFilled(museum, seen)
    const done = newlyCompleted(museum, seen)
    if (!fresh.length && !done.length) return
    setReveal(fresh)
    setCeremony(done)
    const first = done[0] ?? museum.halls.find(item => item.slots.some(slot => fresh.includes(slot.id)))?.id
    if (first) setHall(first)
    sfx('chime')
    writeSeen(childId, markSeen(seen, [...fresh, ...done.map(hallSeenId)]))
  }, [childId, museum])
  if (!childId) return null
  const current = museum.halls.find(item => item.id === hall)!
  const badges = completedHalls(museum)
  const freshSlots = museum.halls.flatMap(item => item.slots.filter(slot => reveal.includes(slot.id)))
  const crowned = museum.halls.find(item => item.id === ceremony[0])
  return <section className="play-museum" aria-labelledby="play-museum-title">
    <h3 id="play-museum-title" className="break-keep"><Landmark size={18} aria-hidden="true" /> 낱말 박물관
      <em className="play-museum-counter">기증 {museum.donated}/{museum.total} · 완성 {badges.done}/{badges.total}</em>
    </h3>
    <div className="play-museum-meter" role="progressbar" aria-label="기증한 낱말" aria-valuemin={0} aria-valuemax={museum.total} aria-valuenow={museum.donated}>
      <span style={{ width: `${(museum.donated / museum.total) * 100}%` }} />
    </div>
    {freshSlots.length > 0 && <div className="play-museum-fresh">
      <strong className="break-keep">오늘 새로 기증</strong>
      <ul>{freshSlots.map((slot, index) => <ExhibitCard key={slot.id} slot={slot} index={index} />)}</ul>
    </div>}
    {crowned && <div className="play-museum-ceremony" role="status">
      <span className="play-museum-ceremony-spot" aria-hidden="true" />
      <span className="play-museum-confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</span>
      <div className="play-museum-ceremony-plaque">
        <p className="break-keep"><Award size={22} aria-hidden="true" /> {crowned.plaque}</p>
        <span className="play-museum-stamp break-keep">관장 인증</span>
      </div>
      <button type="button" className="break-keep" onClick={() => setCeremony(list => list.slice(1))}>{ceremony.length > 1 ? '다음 전시실 보기' : '전시실 둘러보기'}</button>
    </div>}
    <div className="play-museum-tabs" role="tablist" aria-label="전시실 고르기 · 완성 배지">
      {museum.halls.map(item => <button key={item.id} type="button" role="tab" aria-selected={hall === item.id} data-hall={item.id} data-done={item.complete || undefined} onClick={() => setHall(item.id)} className="break-keep">
        {item.complete && <Award size={16} aria-hidden="true" />}{item.name} <small>{item.complete ? '완성' : `${item.filled}/${item.slots.length}`}</small>
      </button>)}
    </div>
    <div className="play-museum-hall" data-hall={current.id} role="tabpanel" aria-label={current.name}>
      <ul className="play-museum-cases">
        {current.slots.map((slot, index) => {
          const fresh = reveal.includes(slot.id)
          const delay = fresh ? { animationDelay: `${index * 120}ms` } : undefined
          return <ExhibitCase key={slot.id} slot={slot} fresh={fresh} delay={delay} onListen={src => { void audio.play(src) }} />
        })}
      </ul>
      {current.plaque
        ? <p className="play-museum-plaque break-keep"><Award size={18} aria-hidden="true" /> {current.plaque}</p>
        : <p className="play-museum-hint break-keep">낱말을 기억하면 진열장이 하나씩 채워져요</p>}
      {!knownWords && <p className="play-museum-hint break-keep">켜진 진열장 수는 기억한 낱말 수예요. 진열장의 낱말은 이 전시실에서 배울 낱말이에요 — 눌러서 들어 봐요.</p>}
    </div>
  </section>
}
