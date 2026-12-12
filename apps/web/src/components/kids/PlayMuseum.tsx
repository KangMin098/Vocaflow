// apps/web/src/components/kids/PlayMuseum.tsx
'use client'
// 낱말 박물관: 기억한 낱말로만 채워지는 전시실. 처음 보는 칸은 조명이 비추며 드러나고, 기증 의식에서 그 낱말을
// 영어 음성(en-US)으로 들려준 뒤 「따라 말해 봐요」를 안내한다(음성을 못 쓰는 기기는 소리·안내를 생략). 성장에 산입하지 않는다.
import { Award, ChevronRight, Landmark, Lock, Mic, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { balancedColumns, buildMuseum, completedHalls, hallSeenId, markSeen, museumPreview, museumQuiz, museumSeenKey, newlyCompleted, newlyFilled, openHalls, parseSeen, visibleSlotCount, type MuseumHall, type MuseumHallId, type MuseumSlot } from '@/lib/play-content/museum'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { canSpeakEnglish, speakEnglish, subscribeVoices } from '@/lib/play-content/speak'
import { KidsFigure } from './KidsFigure'
import { sfx } from '@/lib/play-content/sfx'
import { useKidsAudio } from './useKidsAudio'
import './play-museum.css'

/** 새로 기증한 낱말 띠에 한 번에 보이는 카드 수(첫 연결 때 수십 개가 한꺼번에 쏟아지지 않게) */
const FRESH_STRIP = 12
/** 새 낱말관 줄 단위: 세로 4열·가로 6열 모두 나누어떨어지는 수 */
const WING_ROW = 12

function readSeen(childId: string): string[] {
  try { return parseSeen(window.localStorage.getItem(museumSeenKey(childId))) } catch { return [] }
}
function writeSeen(childId: string, seen: string[]) {
  try { window.localStorage.setItem(museumSeenKey(childId), JSON.stringify(seen)) } catch { /* 저장 불가: 다음에 다시 비춘다 */ }
}
const useCanSpeak = () => useSyncExternalStore(subscribeVoices, canSpeakEnglish, () => false)

function SlotArt({ word, size }: { word: string; size: number }) {
  const known = word ? PLAY_WORDS[word] : undefined
  return known ? <KidsFigure word={known} size={size} /> : <span className="play-museum-letter">{word ? word[0].toUpperCase() : '?'}</span>
}

/** 받침대 하나: 위에서 조명이 비추고, 채운 칸은 낱말 그림을 눌러 살펴본다. 빈 칸은 그 낱말의 실루엣만 보인다. */
function ExhibitCase({ slot, fresh, delay, active, onPick }: { slot: MuseumSlot; fresh: boolean; delay?: CSSProperties; active: boolean; onPick: () => void }) {
  const known = PLAY_WORDS[slot.word]
  const art = <SlotArt word={slot.word} size={72} />
  return <li className="play-museum-case" data-filled={slot.filled || undefined} data-reveal={fresh || undefined} data-active={active || undefined} style={delay}>
    {slot.filled && <span className="play-museum-cone" aria-hidden="true" />}
    {fresh && <span className="play-museum-spot" aria-hidden="true" style={delay} />}
    {slot.filled
      ? <button type="button" className="play-museum-case-art" aria-pressed={active} aria-label={`${slot.word}${known?.ko ? ` ${known.ko}` : ''} 살펴보기`} onClick={onPick}>{art}</button>
      : <span className="play-museum-case-art" aria-hidden="true">{art}</span>}
    <span className="play-museum-plinth" aria-hidden="true" />
    {slot.filled
      ? <span className="play-museum-label"><span lang="en">{slot.word}</span>{known?.ko && <small className="play-museum-ko break-keep">{known.ko}</small>}</span>
      : <span className="play-museum-label play-museum-label-empty break-keep">빈 받침대</span>}
  </li>
}

/** 진열품 살펴보기: 듣기 + 고르기 한 문제(되짚기 연습 — 성장·숙달에 넣지 않는다) */
function ExhibitDetail({ hall, word, pool, canSpeak, onListen, onClose }: { hall: MuseumHallId; word: string; pool: readonly string[]; canSpeak: boolean; onListen: (src: string) => void; onClose: () => void }) {
  const known = PLAY_WORDS[word]
  const quiz = useMemo(() => museumQuiz(hall, word, w => PLAY_WORDS[w]?.ko, pool), [hall, word, pool])
  const [picked, setPicked] = useState<string | null>(null)
  useEffect(() => { setPicked(null) }, [word])
  const right = picked !== null && picked === quiz?.answer
  const listen = known?.audio ? () => onListen(known.audio) : canSpeak ? () => speakEnglish(word) : null
  return <div className="play-museum-detail" role="region" aria-label={`${word} 살펴보기`}>
    <div className="play-museum-detail-head">
      <strong lang="en">{word}</strong>
      {listen && <button type="button" className="play-museum-listen break-keep" onClick={listen}><Volume2 size={20} aria-hidden="true" /> 듣기</button>}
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
    <span className="play-museum-exhibit-art"><SlotArt word={slot.word} size={56} /></span>
    <span className="play-museum-exhibit-word" lang="en">{slot.word}</span>
    {known?.ko && <span className="play-museum-exhibit-ko break-keep">{known.ko}</span>}
  </li>
}

/**
 * 기증 의식: 새로 채운 칸의 낱말을 하나씩 받침대에 올리며 영어로 들려준다. 음성을 쓸 수 있으면 「따라 말해 봐요」 안내와
 * 「다시 듣기」를 보이고, 없으면 소리·안내 없이 낱말만 보인다. 따라 말하기는 녹음·채점하지 않는다(성장에 넣지 않는다).
 */
function DonationRitual({ slots, canSpeak, counted, onDone }: { slots: MuseumSlot[]; canSpeak: boolean; counted: boolean; onDone: () => void }) {
  const [at, setAt] = useState(0)
  const slot = slots[Math.min(at, slots.length - 1)]
  const word = slot?.word
  useEffect(() => { if (canSpeak && word) speakEnglish(word) }, [canSpeak, word])
  if (!slot) return null
  const known = PLAY_WORDS[slot.word]
  const last = at >= slots.length - 1
  return <div className="play-museum-ritual" role="region" aria-label="새 낱말 기증">
    <span className="play-museum-ritual-spot" aria-hidden="true" />
    <p className="play-museum-ritual-title break-keep">{counted ? '새 받침대에 불이 켜졌어요' : '새 진열품 기증'} <small>{at + 1}/{slots.length}</small></p>
    <div className="play-museum-ritual-stage" key={slot.id}>
      <span className="play-museum-ritual-art"><SlotArt word={slot.word} size={96} /></span>
      <span className="play-museum-ritual-plinth" aria-hidden="true" />
    </div>
    <p className="play-museum-ritual-word"><strong lang="en">{slot.word}</strong>{known?.ko && <small className="break-keep">{known.ko}</small>}</p>
    {canSpeak && <p className="play-museum-ritual-say break-keep" role="status"><Mic size={20} aria-hidden="true" /> 따라 말해 봐요: <b lang="en">{slot.word}</b></p>}
    <div className="play-museum-ritual-actions">
      {canSpeak && <button type="button" className="break-keep" onClick={() => speakEnglish(slot.word)}><Volume2 size={20} aria-hidden="true" /> 다시 듣기</button>}
      {last
        ? <button type="button" className="break-keep" data-primary onClick={onDone}>전시실 둘러보기</button>
        : <button type="button" className="break-keep" data-primary onClick={() => { setAt(value => value + 1); sfx('tap') }}>다음 낱말 <ChevronRight size={20} aria-hidden="true" /></button>}
      {!last && <button type="button" className="break-keep" onClick={onDone}>그만 보기</button>}
    </div>
  </div>
}

/** 진열 열 수: 세로(패드)는 최대 4열, 가로는 최대 6열에서 마지막 줄이 비지 않는 수. 새 낱말관은 4·6열 고정. */
function hallColumns(hall: MuseumHall): { cols: number; wide: number; visible: number } {
  if (hall.kind === 'wing') return { cols: 4, wide: 6, visible: visibleSlotCount(hall, WING_ROW) }
  const n = hall.slots.length
  return { cols: balancedColumns(n, 4), wide: balancedColumns(n, 6), visible: n }
}

/** knownWords: 실제 기억 기록의 낱말 목록이 있을 때만 넘긴다. 없으면 기억한 낱말 수로 채운다. */
export function PlayMuseum({ growth, childId, knownWords = null }: { growth: PlayGrowth; childId?: string; knownWords?: readonly string[] | null }) {
  const museum = useMemo(() => buildMuseum(growth, knownWords), [growth, knownWords])
  const [hall, setHall] = useState<MuseumHallId>('animal')
  const [reveal, setReveal] = useState<string[]>([])
  const [ritual, setRitual] = useState(false)
  const [ceremony, setCeremony] = useState<MuseumHallId[]>([])
  const [pick, setPick] = useState<string | null>(null)
  const audio = useKidsAudio()
  const canSpeak = useCanSpeak()
  const tabs = useRef<Map<string, HTMLButtonElement>>(new Map())
  useEffect(() => {
    if (!childId) return
    const seen = readSeen(childId)
    const fresh = newlyFilled(museum, seen)
    const done = newlyCompleted(museum, seen)
    if (!fresh.length && !done.length) return
    setReveal(fresh)
    setRitual(fresh.length > 0)
    setCeremony(done)
    const first = done[0] ?? museum.halls.find(item => item.slots.some(slot => fresh.includes(slot.id)))?.id
    if (first) setHall(first)
    sfx('chime')
    const sizes = new Map(museum.halls.map(item => [item.id, item.slots.length]))
    writeSeen(childId, markSeen(seen, [...fresh, ...done.map(id => hallSeenId(id, sizes.get(id)))]))
  }, [childId, museum])
  useEffect(() => {
    // 고른 전시실 칩이 한 줄 띠 밖에 있으면 보이는 곳으로(세로 스크롤은 건드리지 않는다)
    const tab = tabs.current.get(hall)
    tab?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [hall])
  if (!childId) return null
  const current = museum.halls.find(item => item.id === hall) ?? museum.halls[0]
  const badges = completedHalls(museum)
  const freshSlots = museum.halls.flatMap(item => item.slots.filter(slot => reveal.includes(slot.id)))
  const ritualSlots = freshSlots.filter(slot => slot.word)
  const showRitual = ritual && ritualSlots.length > 0
  const crowned = museum.halls.find(item => item.id === ceremony[0])
  const opened = openHalls(museum)
  const preview = museumPreview(museum)
  const picked = current.slots.find(slot => slot.id === pick && slot.filled)
  const pool = current.slots.filter(slot => slot.filled).map(slot => slot.word)
  const listen = (src: string) => { void audio.play(src) }
  const layout = hallColumns(current)
  const shown = current.slots.slice(0, layout.visible)
  const hidden = current.slots.length - shown.length
  const grid = { ['--cols' as string]: layout.cols, ['--cols-wide' as string]: layout.wide } as CSSProperties
  return <section className="play-museum" aria-labelledby="play-museum-title">
    <h3 id="play-museum-title" className="break-keep"><Landmark size={18} aria-hidden="true" /> 낱말 박물관
      <em className="play-museum-counter">기증 {museum.donated}/{museum.total} · 완성 {badges.done}/{badges.total}</em>
    </h3>
    <div className="play-museum-meter" role="progressbar" aria-label="기증한 낱말" aria-valuemin={0} aria-valuemax={museum.total} aria-valuenow={museum.donated}>
      <span style={{ width: `${(museum.donated / museum.total) * 100}%` }} />
    </div>
    {showRitual && <DonationRitual slots={ritualSlots} canSpeak={canSpeak} counted={museum.mode === 'count'} onDone={() => setRitual(false)} />}
    {!showRitual && freshSlots.length > 0 && <div className="play-museum-fresh">
      <strong className="break-keep">오늘 새로 기증 {freshSlots.length > FRESH_STRIP && <small>{freshSlots.length}개 중 {FRESH_STRIP}개</small>}</strong>
      <ul>{freshSlots.slice(0, FRESH_STRIP).map((slot, index) => <ExhibitCard key={slot.id} slot={slot} index={index} />)}</ul>
    </div>}
    {crowned && !showRitual && <div className="play-museum-ceremony" role="status">
      <span className="play-museum-ceremony-spot" aria-hidden="true" />
      <span className="play-museum-confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</span>
      <div className="play-museum-ceremony-plaque">
        <p className="break-keep"><Award size={22} aria-hidden="true" /> {crowned.plaque}</p>
        <span className="play-museum-stamp break-keep">관장 인증</span>
      </div>
      <button type="button" className="break-keep" onClick={() => setCeremony(list => list.slice(1))}>{ceremony.length > 1 ? '다음 전시실 보기' : '전시실 둘러보기'}</button>
    </div>}
    <div className="play-museum-tabs" role="tablist" aria-label="전시실 고르기 · 완성 배지">
      {opened.map(item => <button key={item.id} ref={node => { if (node) tabs.current.set(item.id, node); else tabs.current.delete(item.id) }} type="button" role="tab" aria-selected={current.id === item.id} data-hall={item.id} data-done={item.complete || undefined} onClick={() => { setHall(item.id); setPick(null) }} className="break-keep">
        {item.complete && <Award size={16} aria-hidden="true" />}{item.name} <small>{item.complete ? '완성' : `${item.filled}/${item.slots.length}`}</small>
      </button>)}
      {preview?.kind === 'locked' && <span className="play-museum-tab-locked break-keep" aria-hidden="true"><Lock size={16} /> {preview.hall.name}</span>}
    </div>
    <div className="play-museum-hall" data-hall={current.id} data-kind={current.kind} role="tabpanel" aria-label={current.name}>
      <div className="play-museum-wall" aria-hidden="true" />
      <ul className="play-museum-cases" style={grid}>
        {shown.map((slot, index) => {
          const fresh = reveal.includes(slot.id)
          const delay = fresh ? { animationDelay: `${Math.min(index, 12) * 120}ms` } : undefined
          return <ExhibitCase key={slot.id} slot={slot} fresh={fresh} delay={delay} active={pick === slot.id} onPick={() => setPick(id => id === slot.id ? null : slot.id)} />
        })}
      </ul>
      {hidden > 0 && <p className="play-museum-hint break-keep">이 전시실에는 빈 받침대가 {hidden}개 더 있어요. 새 낱말을 기억할 때마다 하나씩 채워져요.</p>}
      {picked && <ExhibitDetail hall={current.id} word={picked.word} pool={pool} canSpeak={canSpeak} onListen={listen} onClose={() => setPick(null)} />}
      {current.plaque
        ? <p className="play-museum-plaque break-keep"><Award size={18} aria-hidden="true" /> {current.plaque}</p>
        : <p className="play-museum-hint break-keep">{current.kind === 'wing' ? '다른 놀이에서 만난 새 낱말을 기억하면 여기에 진열돼요' : '낱말을 기억하면 진열장이 하나씩 채워져요'}</p>}
      {museum.mode === 'count' && <p className="play-museum-hint break-keep">켜진 진열장 수는 기억한 낱말 수예요. 진열장의 낱말은 이 전시실에서 배울 낱말이에요 — 눌러서 들어 봐요.</p>}
    </div>
    {preview && <div className="play-museum-next" data-hall={preview.hall.id} data-kind={preview.kind}>
      {preview.kind === 'locked' && <span className="play-museum-next-door" aria-hidden="true"><Lock size={22} /></span>}
      <p className="break-keep">{preview.kind === 'locked'
        ? <><strong>다음 전시실: {preview.hall.name}</strong> 아직 닫혀 있어요. 낱말을 {preview.need}개 더 기억하면 문이 열려요.</>
        : <><strong>{preview.hall.name} 완성까지</strong> 받침대 {preview.left}개 남았어요.</>}</p>
    </div>}
  </section>
}
