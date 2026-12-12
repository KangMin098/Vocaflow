// apps/web/src/components/kids/PlayMuseum.tsx
'use client'
// 낱말 박물관: 기억한 낱말로만 채워지는 전시실. 처음 보는 칸은 조명이 비추며 드러난다. 성장에 산입하지 않는다.
import { Award, Landmark, Lock, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { buildMuseum, completedHalls, hallSeenId, markSeen, museumPreview, museumQuiz, museumSeenKey, newlyCompleted, newlyFilled, openHalls, parseSeen, type MuseumHallId, type MuseumSlot } from '@/lib/play-content/museum'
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

/** 받침대 하나: 위에서 조명이 비추고, 채운 칸은 낱말 그림을 눌러 살펴본다. 빈 칸은 그 낱말의 실루엣만 보인다. */
function ExhibitCase({ slot, fresh, delay, active, onPick }: { slot: MuseumSlot; fresh: boolean; delay?: CSSProperties; active: boolean; onPick: () => void }) {
  const known = PLAY_WORDS[slot.word]
  const art = known ? <KidsFigure word={known} size={72} /> : <span className="play-museum-letter">{slot.word[0].toUpperCase()}</span>
  return <li className="play-museum-case" data-filled={slot.filled || undefined} data-reveal={fresh || undefined} data-active={active || undefined} style={delay}>
    {slot.filled && <span className="play-museum-cone" aria-hidden="true" />}
    {fresh && <span className="play-museum-spot" aria-hidden="true" style={delay} />}
    {slot.filled
      ? <button type="button" className="play-museum-case-art" aria-pressed={active} aria-label={`${slot.word}${known?.ko ? ` ${known.ko}` : ''} 살펴보기`} onClick={onPick}>{art}</button>
      : <span className="play-museum-case-art" aria-hidden="true">{art}</span>}
    <span className="play-museum-plinth" aria-hidden="true" />
    {slot.filled
      ? <span className="play-museum-label">{slot.word}{known?.ko && <small className="play-museum-ko break-keep">{known.ko}</small>}</span>
      : <span className="play-museum-label play-museum-label-empty break-keep">빈 받침대</span>}
  </li>
}

/** 진열품 살펴보기: 듣기 + 고르기 한 문제(되짚기 연습 — 성장·숙달에 넣지 않는다) */
function ExhibitDetail({ hall, word, onListen, onClose }: { hall: MuseumHallId; word: string; onListen: (src: string) => void; onClose: () => void }) {
  const known = PLAY_WORDS[word]
  const quiz = useMemo(() => museumQuiz(hall, word, w => PLAY_WORDS[w]?.ko), [hall, word])
  const [picked, setPicked] = useState<string | null>(null)
  useEffect(() => { setPicked(null) }, [word])
  const right = picked !== null && picked === quiz?.answer
  return <div className="play-museum-detail" role="region" aria-label={`${word} 살펴보기`}>
    <div className="play-museum-detail-head">
      <strong lang="en">{word}</strong>
      {known?.audio && <button type="button" className="play-museum-listen break-keep" onClick={() => onListen(known.audio)}><Volume2 size={20} aria-hidden="true" /> 듣기</button>}
      <button type="button" className="play-museum-close break-keep" onClick={onClose}>닫기</button>
    </div>
    {quiz && <div className="play-museum-quiz">
      <p className="break-keep">무슨 뜻일까요? <small>(연습이에요 — 점수에 들어가지 않아요)</small></p>
      <div className="play-museum-choices">
        {quiz.choices.map(choice => <button key={choice} type="button" className="break-keep" disabled={right} data-state={picked === choice ? (choice === quiz.answer ? 'right' : 'wrong') : undefined} onClick={() => { setPicked(choice); sfx(choice === quiz.answer ? 'chime' : 'tap') }}>{choice}</button>)}
      </div>
      <p className="play-museum-feedback break-keep" role="status">{picked === null ? '' : right ? `맞아요! ${word}는 「${quiz.answer}」예요.` : '다시 골라 봐요. 소리를 한 번 더 들어도 좋아요.'}</p>
    </div>}
  </div>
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
  const [pick, setPick] = useState<string | null>(null)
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
  const opened = openHalls(museum)
  const preview = museumPreview(museum)
  const picked = current.slots.find(slot => slot.id === pick && slot.filled)
  const listen = (src: string) => { void audio.play(src) }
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
      {opened.map(item => <button key={item.id} type="button" role="tab" aria-selected={hall === item.id} data-hall={item.id} data-done={item.complete || undefined} onClick={() => { setHall(item.id); setPick(null) }} className="break-keep">
        {item.complete && <Award size={16} aria-hidden="true" />}{item.name} <small>{item.complete ? '완성' : `${item.filled}/${item.slots.length}`}</small>
      </button>)}
    </div>
    <div className="play-museum-hall" data-hall={current.id} role="tabpanel" aria-label={current.name}>
      <div className="play-museum-wall" aria-hidden="true" />
      <ul className="play-museum-cases">
        {current.slots.map((slot, index) => {
          const fresh = reveal.includes(slot.id)
          const delay = fresh ? { animationDelay: `${index * 120}ms` } : undefined
          return <ExhibitCase key={slot.id} slot={slot} fresh={fresh} delay={delay} active={pick === slot.id} onPick={() => setPick(id => id === slot.id ? null : slot.id)} />
        })}
      </ul>
      {picked && <ExhibitDetail hall={current.id} word={picked.word} onListen={listen} onClose={() => setPick(null)} />}
      {current.plaque
        ? <p className="play-museum-plaque break-keep"><Award size={18} aria-hidden="true" /> {current.plaque}</p>
        : <p className="play-museum-hint break-keep">낱말을 기억하면 진열장이 하나씩 채워져요</p>}
      {!knownWords && <p className="play-museum-hint break-keep">켜진 진열장 수는 기억한 낱말 수예요. 진열장의 낱말은 이 전시실에서 배울 낱말이에요 — 눌러서 들어 봐요.</p>}
    </div>
    {preview && <div className="play-museum-next" data-hall={preview.hall.id} data-kind={preview.kind}>
      {preview.kind === 'locked' && <span className="play-museum-next-door" aria-hidden="true"><Lock size={22} /></span>}
      <p className="break-keep">{preview.kind === 'locked'
        ? <><strong>다음 전시실: {preview.hall.name}</strong> 아직 닫혀 있어요. 낱말을 {preview.need}개 더 기억하면 문이 열려요.</>
        : <><strong>{preview.hall.name} 완성까지</strong> 받침대 {preview.left}개 남았어요.</>}</p>
    </div>}
  </section>
}
