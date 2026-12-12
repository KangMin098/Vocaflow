// apps/web/src/components/kids/PlayMuseum.tsx
'use client'
// 낱말 박물관: 기억한 낱말로만 채워지는 전시실. 처음 보는 칸은 조명이 비추며 드러나고, 낱말이 새로 「기억」이 되면
// 기증 의식에서 관장 부엉이가 그 낱말과 영어 한마디를 들려준 뒤 「따라 말해 봐요」를 안내한다(기기·아이마다 낱말당 한 번,
// 여럿이면 앞 3개 + 「외 n개」. 음성을 못 쓰는 기기는 소리·안내를 생략).
// 주제 전시실 10개 뒤에는 분류별 표본실(동물 표본실·장소 표본실…)과 「여러 낱말관」이 이어진다.
// 진열품 그림: 검토된 낱말 그림 → 색·수 견본 → 분류 아이콘의 「주제 표본」 → 중립 「낱말 카드」 순(MuseumSpecimen).
// 전시실을 완성하면 관장 부엉이가 영어 한 문장으로 해설하고, 그 전시실 낱말로 듣고 고르는 「관람 투어」(3문항)를 연다.
// 투어·되짚기는 연습이다 — 성장·숙달에 산입하지 않는다(기록을 쓰지 않는다).
import { Award, ChevronLeft, ChevronRight, Landmark, Lock, Mic, Route, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { balancedColumns, buildMuseum, completedHalls, curatorLine, donatedFromSeenSlots, donationBatch, donationSpeech, hallNeighbors, hallOfWord, hallSeenId, markSeen, museumDonatedKey, museumPreview, museumQuiz, museumSeenKey, museumTour, newlyCompleted, newlyDonated, newlyFilled, openHalls, parseSeen, stripEdges, visibleSlotCount, WING_ROW, type MuseumHall, type MuseumHallId, type MuseumSlot, type TourQuestion } from '@/lib/play-content/museum'
import { specimenCaption } from '@/lib/play-content/museum-specimen'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { canSpeakEnglish, speakEnglish, subscribeVoices } from '@/lib/play-content/speak'
import { MuseumOwl, SpecimenArt } from './MuseumSpecimen'
import { sfx } from '@/lib/play-content/sfx'
import { useKidsAudio } from './useKidsAudio'
import './play-museum.css'

/** 새로 기증한 낱말 띠에 한 번에 보이는 카드 수(첫 연결 때 수십 개가 한꺼번에 쏟아지지 않게) */
const FRESH_STRIP = 12
/** 이 칸 수 이하인 표본실은 줄을 접지 않고 다 보인다(작은 방은 빈 받침대가 몇 개 남았는지 한눈에) */
const WING_SHOW_ALL = 24

function readSeen(childId: string): string[] {
  try { return parseSeen(window.localStorage.getItem(museumSeenKey(childId))) } catch { return [] }
}
function writeSeen(childId: string, seen: string[]) {
  try { window.localStorage.setItem(museumSeenKey(childId), JSON.stringify(seen)) } catch { /* 저장 불가: 다음에 다시 비춘다 */ }
}
/** 기증 의식을 본 낱말. 기록이 아직 없으면(이 기능 이전 기기) null — 예전 본 칸 기록에서 출발한다. */
function readDonated(childId: string): string[] | null {
  try {
    const raw = window.localStorage.getItem(museumDonatedKey(childId))
    return raw === null ? null : parseSeen(raw)
  } catch { return [] }
}
function writeDonated(childId: string, words: string[]) {
  try { window.localStorage.setItem(museumDonatedKey(childId), JSON.stringify(words)) } catch { /* 저장 불가: 다음에 다시 의식을 연다 */ }
}
const useCanSpeak = () => useSyncExternalStore(subscribeVoices, canSpeakEnglish, () => false)
const reducedMotion = () => { try { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false } catch { return false } }

/** 받침대 하나: 위에서 조명이 비추고, 채운 칸은 진열품을 눌러 살펴본다. 빈 칸은 실루엣(새 낱말관은 빈 액자)만 보인다. */
function ExhibitCase({ slot, fresh, delay, active, onPick }: { slot: MuseumSlot; fresh: boolean; delay?: CSSProperties; active: boolean; onPick: () => void }) {
  const caption = slot.word ? specimenCaption(slot.word) : null
  const art = <SpecimenArt word={slot.word} size={72} filled={slot.filled} />
  const inspectable = slot.filled && !!slot.word
  return <li className="play-museum-case" data-filled={slot.filled || undefined} data-reveal={fresh || undefined} data-active={active || undefined} style={delay}>
    {slot.filled && <span className="play-museum-cone" aria-hidden="true" />}
    {fresh && <span className="play-museum-spot" aria-hidden="true" style={delay} />}
    {inspectable
      ? <button type="button" className="play-museum-case-art" aria-pressed={active} aria-label={`${slot.word}${caption ? ` ${caption}` : ''} 살펴보기`} onClick={onPick}>{art}</button>
      : <span className="play-museum-case-art" aria-hidden="true">{art}</span>}
    <span className="play-museum-plinth" aria-hidden="true" />
    {inspectable
      ? <span className="play-museum-label"><span lang="en">{slot.word}</span>{caption && <small className="play-museum-ko break-keep">{caption}</small>}</span>
      : slot.filled
        ? <span className="play-museum-label break-keep"><small className="play-museum-ko">기억한 낱말</small></span>
        : <span className="play-museum-label play-museum-label-empty break-keep">빈 받침대</span>}
  </li>
}

/** 진열품 살펴보기: 듣기 + 고르기 한 문제(되짚기 연습 — 성장·숙달에 넣지 않는다) */
function ExhibitDetail({ hall, word, pool, say, onClose }: { hall: MuseumHallId; word: string; pool: readonly string[]; say: ((word: string) => void) | null; onClose: () => void }) {
  const quiz = useMemo(() => museumQuiz(hall, word, w => PLAY_WORDS[w]?.ko, pool), [hall, word, pool])
  const [picked, setPicked] = useState<string | null>(null)
  useEffect(() => { setPicked(null) }, [word])
  const right = picked !== null && picked === quiz?.answer
  const caption = specimenCaption(word)
  return <div className="play-museum-detail" role="region" aria-label={`${word} 살펴보기`}>
    <div className="play-museum-detail-head">
      <strong lang="en">{word}</strong>
      {say && <button type="button" className="play-museum-listen break-keep" onClick={() => say(word)}><Volume2 size={20} aria-hidden="true" /> 듣기</button>}
      <button type="button" className="play-museum-close break-keep" onClick={onClose}>닫기</button>
    </div>
    {!quiz && caption && <p className="play-museum-detail-note break-keep">{caption}{caption.endsWith('표본') ? ' — 이 낱말이 속한 무리를 보여 주는 표시예요' : ''}</p>}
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
  const caption = slot.word ? specimenCaption(slot.word) : '기억한 낱말'
  return <li className="play-museum-exhibit" style={{ animationDelay: `${index * 140}ms` }}>
    <span className="play-museum-exhibit-art"><SpecimenArt word={slot.word} size={56} /></span>
    {slot.word && <span className="play-museum-exhibit-word" lang="en">{slot.word}</span>}
    {caption && <span className="play-museum-exhibit-ko break-keep">{caption}</span>}
  </li>
}

/**
 * 기증 의식: 낱말이 새로 「기억」이 되어 박물관에 들어오면 관장 부엉이가 그 낱말과 영어 한마디를 들려준다(en-US 한 문장).
 * 한꺼번에 많이 들어오면 앞 3개만 받침대에 올리고 나머지는 「외 n개」로 알린다. 받침대를 누르면 그 낱말을 다시 듣는다.
 * 음성을 쓸 수 있으면 「따라 말해 봐요」와 「다시 듣기」를 보이고, 없으면 글로만. 따라 말하기는 녹음·채점하지 않는다.
 */
function DonationCeremony({ words, canSpeak, counted, say, onDone }: { words: string[]; canSpeak: boolean; counted: boolean; say: (word: string) => void; onDone: () => void }) {
  const speech = donationSpeech(words)
  const en = speech?.en ?? ''
  // 묶음이 바뀔 때만 말한다(다시 그려도 되풀이하지 않는다)
  useEffect(() => { if (canSpeak && en) speakEnglish(en) }, [canSpeak, en])
  if (!speech) return null
  const { shown, more } = donationBatch(words)
  return <div className="play-museum-ritual" role="region" aria-label="새 낱말 기증" data-count={shown.length}>
    <span className="play-museum-ritual-spot" aria-hidden="true" />
    <p className="play-museum-ritual-title break-keep">{counted ? '새 받침대에 불이 켜졌어요' : '새 진열품 기증'} <small>낱말 {words.length}개</small></p>
    <div className="play-museum-ritual-curator">
      <MuseumOwl size={72} talking />
      <p className="play-museum-ritual-bubble"><b className="break-keep">관장 부엉이</b><strong lang="en">{speech.en}</strong><small className="break-keep">{speech.ko}</small></p>
    </div>
    <ul className="play-museum-ritual-gifts">
      {shown.map((word, index) => {
        const caption = specimenCaption(word)
        const body = <>
          <span className="play-museum-ritual-art"><SpecimenArt word={word} size={88} /></span>
          <span className="play-museum-ritual-plinth" aria-hidden="true" />
          <span className="play-museum-ritual-word"><strong lang="en">{word}</strong>{caption && <small className="break-keep">{caption}</small>}</span>
        </>
        return <li key={word} className="play-museum-ritual-gift" style={{ animationDelay: `${index * 180}ms` }}>
          {canSpeak || PLAY_WORDS[word]?.audio
            ? <button type="button" aria-label={`${word}${caption ? ` ${caption}` : ''} 듣기`} onClick={() => say(word)}>{body}</button>
            : <span>{body}</span>}
        </li>
      })}
    </ul>
    {more > 0 && <p className="play-museum-ritual-more break-keep">외 {more}개 낱말도 전시실에 놓였어요</p>}
    {canSpeak && <p className="play-museum-ritual-say break-keep" role="status"><Mic size={20} aria-hidden="true" /> 따라 말해 봐요: <b lang="en">{shown.join(', ')}</b></p>}
    <div className="play-museum-ritual-actions">
      {canSpeak && <button type="button" className="break-keep" onClick={() => speakEnglish(speech.en)}><Volume2 size={20} aria-hidden="true" /> 다시 듣기</button>}
      <button type="button" className="break-keep" data-primary onClick={onDone}>전시실 둘러보기</button>
    </div>
  </div>
}

/**
 * 관람 투어: 관장 부엉이가 진열품 이름을 영어로 들려주면 맞는 진열품을 고른다(3문항). 틀려도 다시 고른다.
 * 그림만으로 구별되는 문제(검토된 낱말 그림)는 그림만, 주제 표본·낱말 카드가 섞이면 철자 라벨이 있는 표본으로 고른다.
 * 연습이다 — 결과를 저장하지 않고 성장·숙달에 넣지 않는다.
 */
function MuseumTour({ hall, questions, say, onClose }: { hall: MuseumHall; questions: TourQuestion[]; say: (word: string) => void; onClose: () => void }) {
  const [at, setAt] = useState(0)
  const [wrong, setWrong] = useState<string[]>([])
  const [solved, setSolved] = useState(false)
  const [firstTry, setFirstTry] = useState(0)
  const done = at >= questions.length
  const q = questions[Math.min(at, questions.length - 1)]
  const asked = done ? null : q?.word ?? null
  // 문제가 바뀔 때만 들려준다(다시 그려도 되풀이하지 않는다)
  useEffect(() => { if (asked) say(asked) }, [at, asked, say])
  const pick = (choice: string) => {
    if (solved) return
    if (choice === q.word) { setSolved(true); if (!wrong.length) setFirstTry(n => n + 1); sfx('chime') }
    else { setWrong(list => list.includes(choice) ? list : [...list, choice]); sfx('tap') }
  }
  const next = () => { setAt(n => n + 1); setWrong([]); setSolved(false) }
  const again = () => { setAt(0); setWrong([]); setSolved(false); setFirstTry(0) }
  if (done) return <div className="play-museum-tour" role="region" aria-label={`${hall.name} 관람 투어`} data-done>
    <MuseumOwl size={72} />
    <p className="play-museum-tour-title break-keep">투어 끝! 한 번에 맞힌 진열품 <b>{firstTry}/{questions.length}</b></p>
    <p className="play-museum-tour-note break-keep">연습이라 성장 기록에는 들어가지 않아요.</p>
    <div className="play-museum-tour-actions">
      <button type="button" className="break-keep" data-primary onClick={again}>투어 다시 하기</button>
      <button type="button" className="break-keep" onClick={onClose}>전시실로 돌아가기</button>
    </div>
  </div>
  const pictureOnly = q.choices.every(choice => !!PLAY_WORDS[choice])
  return <div className="play-museum-tour" role="region" aria-label={`${hall.name} 관람 투어`}>
    <div className="play-museum-tour-head">
      <MuseumOwl size={64} talking />
      <p className="play-museum-tour-title break-keep">관람 투어 <small>{at + 1}/{questions.length}</small><span>부엉이가 말한 진열품을 골라요</span></p>
      <button type="button" className="play-museum-listen break-keep" onClick={() => say(q.word)}><Volume2 size={20} aria-hidden="true" /> 다시 듣기</button>
    </div>
    <div className="play-museum-tour-choices" key={at}>
      {q.choices.map((choice, index) => {
        const state = solved && choice === q.word ? 'right' : wrong.includes(choice) ? 'wrong' : undefined
        const label = pictureOnly ? `${index + 1}번 그림 ${PLAY_WORDS[choice]?.ko ?? ''}`.trim() : choice
        return <button key={choice} type="button" data-choice={choice} data-state={state} aria-label={label} disabled={solved && choice !== q.word} onClick={() => pick(choice)}>
          <SpecimenArt word={choice} size={96} />
          {!pictureOnly && <span className="sr-only" lang="en">{choice}</span>}
        </button>
      })}
    </div>
    <p className="play-museum-feedback break-keep" role="status">{solved ? <>맞아요! <b lang="en">{q.word}</b></> : wrong.length ? '다시 들어 보고 골라 봐요.' : ''}</p>
    <div className="play-museum-tour-actions">
      {solved && <button type="button" className="break-keep" data-primary onClick={next}>{at + 1 < questions.length ? <>다음 진열품 <ChevronRight size={20} aria-hidden="true" /></> : '투어 마치기'}</button>}
      <button type="button" className="break-keep" onClick={onClose}>그만하기</button>
    </div>
  </div>
}

/** 관장 부엉이 자리: 완성한 전시실은 영어 해설 + 듣기 + 관람 투어, 아직이면 완성하면 무엇이 열리는지 알려 준다. */
function CuratorDesk({ hall, canSpeak, tourReady, onTour }: { hall: MuseumHall; canSpeak: boolean; tourReady: boolean; onTour: () => void }) {
  const line = curatorLine(hall.id)
  if (!hall.complete) {
    const left = hall.slots.length - hall.filled
    return <div className="play-museum-curator" data-state="waiting">
      <MuseumOwl size={64} />
      <p className="break-keep"><b>관장 부엉이</b> 받침대 {left}개를 더 채우면 이 전시실을 영어로 소개하고 관람 투어를 열어 줄게요.</p>
    </div>
  }
  return <div className="play-museum-curator" data-state="ready">
    <MuseumOwl size={72} talking />
    <div className="play-museum-curator-say">
      {hall.plaque && <p className="play-museum-plaque break-keep"><Award size={18} aria-hidden="true" /> {hall.plaque}</p>}
      <p className="play-museum-curator-line"><strong lang="en">{line.en}</strong><small className="break-keep">{line.ko}</small></p>
      <div className="play-museum-curator-actions">
        {canSpeak && <button type="button" className="break-keep" onClick={() => speakEnglish(line.en)}><Volume2 size={20} aria-hidden="true" /> 해설 듣기</button>}
        {tourReady && <button type="button" className="break-keep" data-primary onClick={onTour}><Route size={20} aria-hidden="true" /> 관람 투어 (3문제)</button>}
      </div>
    </div>
  </div>
}

/**
 * 진열 열 수: 세로(패드)는 최대 4열, 가로는 최대 6열에서 마지막 줄이 비지 않는 수.
 * 큰 표본실(24칸 넘게)은 4·6열 고정에 채운 칸 + 다음 줄까지만, 작은 표본실은 주제 전시실처럼 다 보인다.
 */
function hallColumns(hall: MuseumHall): { cols: number; wide: number; visible: number } {
  if (hall.kind === 'wing' && hall.slots.length > WING_SHOW_ALL) return { cols: 4, wide: 6, visible: visibleSlotCount(hall, WING_ROW) }
  const n = hall.slots.length
  return { cols: balancedColumns(n, 4), wide: balancedColumns(n, 6), visible: n }
}

/** 표본실 장식 차례(4가지 방을 표본실 차례대로 돌려 쓴다) */
const wingTheme = (halls: readonly MuseumHall[], hall: MuseumHall) => hall.kind === 'wing' ? String(halls.filter(item => item.kind === 'wing').findIndex(item => item.id === hall.id) % 4) : undefined

/** knownWords: 실제 기억 기록의 낱말 목록이 있을 때만 넘긴다. 없으면 기억한 낱말 수로 채운다. */
export function PlayMuseum({ growth, childId, knownWords = null }: { growth: PlayGrowth; childId?: string; knownWords?: readonly string[] | null }) {
  const museum = useMemo(() => buildMuseum(growth, knownWords), [growth, knownWords])
  const [hall, setHall] = useState<MuseumHallId>('animal')
  const [reveal, setReveal] = useState<string[]>([])
  const [ritual, setRitual] = useState(false)
  const [gifts, setGifts] = useState<string[]>([])
  const [ceremony, setCeremony] = useState<MuseumHallId[]>([])
  const [pick, setPick] = useState<string | null>(null)
  const [tour, setTour] = useState<MuseumHallId | null>(null)
  const [edges, setEdges] = useState({ start: false, end: false })
  const audio = useKidsAudio()
  const canSpeak = useCanSpeak()
  const tabs = useRef<Map<string, HTMLButtonElement>>(new Map())
  const strip = useRef<HTMLDivElement | null>(null)
  const play = audio.play
  /** 낱말 소리: 녹음 파일이 있으면 그 파일, 없으면 기기 영어 음성 */
  const say = useCallback((word: string) => {
    const src = PLAY_WORDS[word]?.audio
    if (src) void play(src)
    else if (canSpeak) speakEnglish(word)
  }, [play, canSpeak])
  useEffect(() => {
    if (!childId) return
    const seen = readSeen(childId)
    const fresh = newlyFilled(museum, seen)
    const done = newlyCompleted(museum, seen)
    // 낱말 방식: 새로 「기억」이 된 낱말(이 기기에서 처음)만 기증 의식에. 문턱 방식: 새로 켠 주제 칸의 낱말을 그대로 보인다.
    const donated = museum.mode === 'words' ? readDonated(childId) ?? donatedFromSeenSlots(museum, seen) : []
    const freshSet = new Set(fresh)
    const arrived = museum.mode === 'words'
      ? newlyDonated(museum, donated)
      : museum.halls.flatMap(item => item.slots.filter(slot => freshSet.has(slot.id) && slot.word).map(slot => slot.word))
    if (!fresh.length && !done.length && !arrived.length) return
    setReveal(fresh)
    setGifts(arrived)
    setRitual(arrived.length > 0)
    setCeremony(done)
    const first = done[0] ?? (arrived[0] ? hallOfWord(arrived[0]) : null) ?? museum.halls.find(item => item.slots.some(slot => freshSet.has(slot.id)))?.id
    if (first) setHall(first)
    sfx(arrived.length ? 'gift' : 'chime')
    const sizes = new Map(museum.halls.map(item => [item.id, item.slots.length]))
    writeSeen(childId, markSeen(seen, [...fresh, ...done.map(id => hallSeenId(id, sizes.get(id)))]))
    if (museum.mode === 'words' && arrived.length) writeDonated(childId, markSeen(donated, arrived))
  }, [childId, museum])
  useEffect(() => {
    // 고른 전시실 칩이 한 줄 띠 밖에 있으면 보이는 곳으로(세로 스크롤은 건드리지 않는다)
    const tab = tabs.current.get(hall)
    tab?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [hall])
  const measure = useCallback(() => {
    const el = strip.current
    if (!el) return
    const next = stripEdges(el.scrollLeft, el.clientWidth, el.scrollWidth)
    setEdges(prev => prev.start === next.start && prev.end === next.end ? prev : next)
  }, [])
  useEffect(() => {
    measure()
    const el = strip.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [measure, museum, childId])
  const freshSlots = museum.halls.flatMap(item => item.slots.filter(slot => reveal.includes(slot.id)))
  const ritualOn = ritual && gifts.length > 0
  const crowned = ritualOn ? undefined : museum.halls.find(item => item.id === ceremony[0])
  useEffect(() => {
    // 전시실 완성 의식: 관장 부엉이가 영어 한 문장으로 해설한다(음성을 못 쓰는 기기는 글로만)
    if (crowned && canSpeak) speakEnglish(curatorLine(crowned.id).en)
  }, [crowned, canSpeak])
  if (!childId) return null
  const current = museum.halls.find(item => item.id === hall) ?? museum.halls[0]
  const badges = completedHalls(museum)
  const opened = openHalls(museum)
  const preview = museumPreview(museum)
  const picked = current.slots.find(slot => slot.id === pick && slot.filled && slot.word)
  const pool = current.slots.filter(slot => slot.filled).map(slot => slot.word)
  const layout = hallColumns(current)
  const shown = current.slots.slice(0, layout.visible)
  const hidden = current.slots.length - shown.length
  const grid = { ['--cols' as string]: layout.cols, ['--cols-wide' as string]: layout.wide } as CSSProperties
  const questions = current.complete ? museumTour(current) : []
  const tourReady = questions.length === 3 && questions.every(item => !!PLAY_WORDS[item.word]?.audio || canSpeak)
  const touring = tour === current.id && tourReady
  const route = hallNeighbors(opened, current.id)
  const go = (id: MuseumHallId) => { setHall(id); setPick(null); setTour(null) }
  const scrollStrip = (dir: 1 | -1) => {
    const el = strip.current
    if (!el) return
    try { el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: reducedMotion() ? 'auto' : 'smooth' }) } catch { el.scrollLeft += dir * el.clientWidth * 0.7 }
  }
  const sayWord = PLAY_WORDS[picked?.word ?? '']?.audio || canSpeak ? say : null
  return <section className="play-museum" aria-labelledby="play-museum-title">
    <h3 id="play-museum-title" className="break-keep"><Landmark size={18} aria-hidden="true" /> 낱말 박물관
      <em className="play-museum-counter">기증 {museum.donated}/{museum.total} · 완성 {badges.done}/{badges.total}</em>
    </h3>
    <div className="play-museum-meter" role="progressbar" aria-label="기증한 낱말" aria-valuemin={0} aria-valuemax={museum.total} aria-valuenow={museum.donated}>
      <span style={{ width: `${(museum.donated / museum.total) * 100}%` }} />
    </div>
    {ritualOn && <DonationCeremony words={gifts} canSpeak={canSpeak} counted={museum.mode === 'count'} say={say} onDone={() => setRitual(false)} />}
    {!ritualOn && freshSlots.length > 0 && <div className="play-museum-fresh">
      <strong className="break-keep">오늘 새로 기증 {freshSlots.length > FRESH_STRIP && <small>{freshSlots.length}개 중 {FRESH_STRIP}개</small>}</strong>
      <ul>{freshSlots.slice(0, FRESH_STRIP).map((slot, index) => <ExhibitCard key={slot.id} slot={slot} index={index} />)}</ul>
    </div>}
    {crowned && <div className="play-museum-ceremony" role="status">
      <span className="play-museum-ceremony-spot" aria-hidden="true" />
      <span className="play-museum-confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</span>
      <div className="play-museum-ceremony-plaque">
        <p className="break-keep"><Award size={22} aria-hidden="true" /> {crowned.plaque}</p>
        <span className="play-museum-stamp break-keep">관장 인증</span>
      </div>
      <div className="play-museum-ceremony-owl">
        <MuseumOwl size={72} talking />
        <p><strong lang="en">{curatorLine(crowned.id).en}</strong><small className="break-keep">{curatorLine(crowned.id).ko}</small></p>
      </div>
      <button type="button" className="break-keep" onClick={() => setCeremony(list => list.slice(1))}>{ceremony.length > 1 ? '다음 전시실 보기' : '전시실 둘러보기'}</button>
    </div>}
    <div className="play-museum-strip" data-more-start={edges.start || undefined} data-more-end={edges.end || undefined}>
      {edges.start && <button type="button" className="play-museum-more" data-dir="start" aria-label="앞 전시실 칩 보기" onClick={() => scrollStrip(-1)}><ChevronLeft size={24} aria-hidden="true" /></button>}
      <div ref={strip} className="play-museum-tabs" role="tablist" aria-label="전시실 고르기 · 완성 배지" onScroll={measure}>
        {opened.map(item => <button key={item.id} ref={node => { if (node) tabs.current.set(item.id, node); else tabs.current.delete(item.id) }} type="button" role="tab" aria-selected={current.id === item.id} data-hall={item.id} data-done={item.complete || undefined} onClick={() => go(item.id)} className="break-keep">
          {item.complete && <Award size={16} aria-hidden="true" />}{item.name} <small>{item.complete ? '완성' : `${item.filled}/${item.slots.length}`}</small>
        </button>)}
        {preview?.kind === 'locked' && <span className="play-museum-tab-locked break-keep" aria-hidden="true"><Lock size={16} /> {preview.hall.name}</span>}
      </div>
      {edges.end && <button type="button" className="play-museum-more" data-dir="end" aria-label="전시실 칩 더 보기" onClick={() => scrollStrip(1)}><ChevronRight size={24} aria-hidden="true" /></button>}
    </div>
    <div className="play-museum-hall" data-hall={current.id} data-kind={current.kind} data-wing={wingTheme(museum.halls, current)} role="tabpanel" aria-label={current.name}>
      <div className="play-museum-wall" aria-hidden="true" />
      <div className="play-museum-lights" aria-hidden="true"><i /><i /><i /></div>
      <div className="play-museum-floor" aria-hidden="true" />
      <p className="play-museum-sign break-keep" aria-hidden="true">{current.name}</p>
      <ul className="play-museum-cases" style={grid}>
        {shown.map((slot, index) => {
          const fresh = reveal.includes(slot.id)
          const delay = fresh ? { animationDelay: `${Math.min(index, 12) * 120}ms` } : undefined
          return <ExhibitCase key={slot.id} slot={slot} fresh={fresh} delay={delay} active={pick === slot.id} onPick={() => setPick(id => id === slot.id ? null : slot.id)} />
        })}
      </ul>
      {hidden > 0 && <p className="play-museum-hint break-keep">이 전시실에는 빈 받침대가 {hidden}개 더 있어요. 새 낱말을 기억할 때마다 하나씩 채워져요.</p>}
      {picked && <ExhibitDetail hall={current.id} word={picked.word} pool={pool} say={sayWord} onClose={() => setPick(null)} />}
      {touring
        ? <MuseumTour key={current.id} hall={current} questions={questions} say={say} onClose={() => setTour(null)} />
        : <CuratorDesk hall={current} canSpeak={canSpeak} tourReady={tourReady} onTour={() => { setTour(current.id); setPick(null) }} />}
      {!current.complete && current.kind === 'wing' && <p className="play-museum-hint break-keep">{current.id === 'wing-misc'
        ? '다른 놀이에서 만난 낱말 중 표본실 분류에 없는 낱말을 기억하면 여기에 진열돼요. 그림이 없는 낱말은 낱말 카드나 색·수 견본으로 놓여요.'
        : `다른 놀이에서 만난 ${current.name.replace(/ 표본실$/, '')} 낱말을 기억하면 여기에 진열돼요. 이 표본실 받침대는 모두 ${current.slots.length}개예요.`}</p>}
      {museum.mode === 'count' && <p className="play-museum-hint break-keep">켜진 진열장 수는 기억한 낱말 수예요. 진열장의 낱말은 이 전시실에서 배울 낱말이에요 — 눌러서 들어 봐요.</p>}
      {(route.prev || route.next) && <nav className="play-museum-route" aria-label="전시실 이동">
        {route.prev && <button type="button" className="break-keep" data-dir="prev" onClick={() => go(route.prev!.id)}><ChevronLeft size={22} aria-hidden="true" /> {route.prev.name}</button>}
        {route.next && <button type="button" className="break-keep" data-dir="next" onClick={() => go(route.next!.id)}>{route.next.name} <ChevronRight size={22} aria-hidden="true" /></button>}
      </nav>}
    </div>
    {preview && <div className="play-museum-next" data-hall={preview.hall.id} data-kind={preview.kind}>
      {preview.kind === 'locked' && <span className="play-museum-next-door" aria-hidden="true"><Lock size={22} /></span>}
      <p className="break-keep">{preview.kind === 'locked'
        ? <><strong>다음 전시실: {preview.hall.name}</strong> 아직 닫혀 있어요. 낱말을 {preview.need}개 더 기억하면 문이 열려요.</>
        : <><strong>{preview.hall.name} 완성까지</strong> 받침대 {preview.left}개 남았어요.</>}</p>
    </div>}
  </section>
}
