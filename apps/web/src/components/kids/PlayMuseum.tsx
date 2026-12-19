// apps/web/src/components/kids/PlayMuseum.tsx
'use client'
// 낱말 박물관: 기억한 낱말로만 채워지는 전시실. 처음 보는 칸은 조명이 비추며 드러나고, 낱말이 새로 「기억」이 되면
// 기증 의식에서 관장 부엉이가 그 낱말과 영어 한마디를 들려준 뒤 「따라 말해 봐요」를 안내한다(기기·아이마다 낱말당 한 번,
// 여럿이면 앞 3개 + 「외 n개」. 음성을 못 쓰는 기기는 소리·안내를 생략).
// 주제 전시실 10개 뒤에는 분류별 표본실(동물 표본실·장소 표본실…)과 「여러 낱말관」이 이어진다.
// 진열품 그림: 검토된 낱말 그림 → 색·수 견본 → 분류 아이콘의 「주제 표본」 → 중립 「낱말 카드」 순(MuseumSpecimen).
// 전시실을 완성하면 관장 부엉이가 영어 한 문장으로 해설하고, 그 전시실 낱말로 듣고 고르는 「관람 투어」(3문항)를 연다.
// 투어·되짚기는 연습이다 — 성장·숙달에 산입하지 않는다(기록을 쓰지 않는다).
// 영구 전시: 한 번 기억한 낱말(growth.learnedWords)과 이 기기의 기증 기록은 사라지지 않는다. 지금 기억 목록에 없는 전시물은
// 「빛이 바랜 전시물」로 흐리게 두고, 누르면 그 낱말을 듣고 셋 중 찾는다 — 맞히면 오늘 하루 다시 반짝인다(기기 표시만).
// 되살리기의 첫 답만 「다시 떠올리기」 입구(usePlayRecall)로 보내 다시 만나기와 같은 서버 증거로 남긴다. 서버가 맞았다고 하면
// 전시물이 다시 밝아지며 「기억 기록」, 틀렸다고 하면 다정한 재도전(벌칙 없음 · 전시물은 그대로), 기록되지 않으면(null) 기기 연출만.
// 진열품 살펴보기에는 그 낱말의 짧은 영어 예문(museumSentence)을 음성으로 들려준다. 기증 의식에서도 예문 한 줄을 들려주고
// 문장 속에서 새 진열품 낱말을 한 번 찾게 한다(연습 · 기록 없음).
// 수 방식(낱말 목록 없음)은 칸이 다 켜져도 「전시실 완성」 패·명판·의식을 보이지 않는다 — 낱말 이름 없이 완성을 주장하지 않는다.
import { Award, ChevronLeft, ChevronRight, Landmark, Lock, Mic, Route, Sparkles, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { seoulDay, type PlayGrowth } from '@/lib/play-content/growth'
import { balancedColumns, buildMuseum, compactDonated, compactSeen, curatorLine, donatedFromSeenSlots, donationBatch, donationCheck, donationPlaced, donationSpeech, dropTarget, goalLine, hallAwaiting, hallClaimable, hallNeighbors, hallOfWord, hallSeenId, markSeen, museumDonatedKey, museumGoal, museumPreview, museumQuiz, museumRevivedKey, museumSeenKey, museumSentence, museumTour, newlyCompleted, newlyDonated, newlyFilled, openHalls, parseRevived, parseSeen, reviveQuestion, reviveWord, serializeRevived, stripEdges, swipeStep, visibleSlotCount, walkDirection, WING_ROW, type MuseumHall, type MuseumHallId, type MuseumSlot, type SentenceCheck, type TourQuestion } from '@/lib/play-content/museum'
import { specimenCaption } from '@/lib/play-content/museum-specimen'
import { PLAY_WORDS } from '@/lib/play-content/words'
import type { CompanionState } from '@/lib/play-content/companions'
import { josa } from '@/lib/play-content/josa'
import { wordAct, type WordAct } from '@/lib/play-content/pet-play'
import { canSpeakEnglish, speakEnglish, subscribeVoices } from '@/lib/play-content/speak'
import { MuseumOwl, SpecimenArt } from './MuseumSpecimen'
import { usePlayRecall, type PlayRecall } from './PlayRecall'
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
/** 오늘 다시 반짝인 전시물(기기 표시만 · 허브 동기화 밖) */
function readRevived(childId: string, day: number): string[] {
  try { return parseRevived(window.localStorage.getItem(museumRevivedKey(childId)), day) } catch { return [] }
}
function writeRevived(childId: string, day: number, words: string[]) {
  try { window.localStorage.setItem(museumRevivedKey(childId), serializeRevived(day, words)) } catch { /* 저장 불가: 이번 화면에서만 반짝인다 */ }
}
const useCanSpeak = () => useSyncExternalStore(subscribeVoices, canSpeakEnglish, () => false)
const reducedMotion = () => { try { return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false } catch { return false } }

/**
 * 받침대 하나: 위에서 조명이 비추고, 채운 칸은 진열품을 눌러 살펴본다. 빈 칸은 실루엣(아직 못 만난 낱말 — 표본실·수 방식은 빈 액자)만.
 * 빛이 바랜 전시물(faded)은 그림을 흐리게, 낱말 이름을 감춰 두고 누르면 「다시 만나기」로 간다. 오늘 되찾은 전시물은 반짝인다.
 */
function ExhibitCase({ slot, order, fresh, faded, revived, relit, pending, delay, active, onPick }: { slot: MuseumSlot; order: number; fresh: boolean; faded: boolean; revived: boolean; relit: boolean; pending: boolean; delay?: CSSProperties; active: boolean; onPick: () => void }) {
  const caption = slot.word ? specimenCaption(slot.word) : null
  const art = <SpecimenArt word={slot.word} size={72} filled={slot.filled} />
  const inspectable = slot.filled && !!slot.word
  const label = pending
    ? `${slot.word} — 기증 카드를 받침대에 놓으러 가기`
    : faded ? `빛이 바랜 전시물 ${order}번 — 듣고 다시 찾기` : `${slot.word}${caption ? ` ${caption}` : ''}${relit ? ' 기억 기록된 전시물' : revived ? ' 다시 반짝이는 전시물' : ''} 살펴보기`
  // 직접 기증 전(pending): 받침대는 비어 있고 진열품 자리만 점선 — 아이가 의식에서 카드를 놓아야 진열이 확정된다
  if (pending) return <li className="play-museum-case" data-pending style={delay}>
    <button type="button" className="play-museum-case-art" aria-label={label} onClick={onPick}>{art}</button>
    <span className="play-museum-plinth" aria-hidden="true" />
    <span className="play-museum-label play-museum-label-empty break-keep"><span lang="en">{slot.word}</span><small className="play-museum-ko">기증을 기다려요</small></span>
  </li>
  return <li className="play-museum-case" data-filled={slot.filled || undefined} data-dim={faded || undefined} data-revived={revived || undefined} data-relit={relit || undefined} data-reveal={fresh || undefined} data-active={active || undefined} style={delay}>
    {relit && <span className="play-museum-relight" aria-hidden="true" />}
    {slot.filled && !faded && <span className="play-museum-cone" aria-hidden="true" />}
    {fresh && <span className="play-museum-spot" aria-hidden="true" style={delay} />}
    {revived && <span className="play-museum-sparkle" aria-hidden="true"><Sparkles size={22} /></span>}
    {inspectable
      ? <button type="button" className="play-museum-case-art" aria-pressed={active} aria-label={label} onClick={onPick}>{art}</button>
      : <span className="play-museum-case-art" aria-hidden="true">{art}</span>}
    <span className="play-museum-plinth" aria-hidden="true" />
    {faded
      ? <span className="play-museum-label play-museum-label-dim break-keep"><small className="play-museum-ko">빛이 바랜 전시물</small></span>
      : inspectable
        ? <span className="play-museum-label"><span lang="en">{slot.word}</span>{relit ? <small className="play-museum-recorded break-keep">기억 기록</small> : revived ? <small className="play-museum-ko break-keep">다시 반짝여요</small> : caption && <small className="play-museum-ko break-keep">{caption}</small>}</span>
        : slot.filled
          ? <span className="play-museum-label break-keep"><small className="play-museum-ko">기억한 낱말</small></span>
          : <span className="play-museum-label play-museum-label-empty break-keep">{slot.word ? '아직 못 만난 낱말' : '빈 받침대'}</span>}
  </li>
}

/** 전시물 예문: 그 낱말의 짧은 영어 한 문장. 음성을 쓸 수 있으면 「예문 듣기」 */
function ExhibitSentence({ word, canSpeak }: { word: string; canSpeak: boolean }) {
  const sentence = museumSentence(word)
  if (!sentence) return null
  return <p className="play-museum-sentence">
    <span lang="en">{sentence}</span>
    {canSpeak && <button type="button" className="play-museum-listen break-keep" onClick={() => speakEnglish(sentence)}><Volume2 size={20} aria-hidden="true" /> 예문 듣기</button>}
  </p>
}

/**
 * 빛이 바랜 전시물 다시 만나기: 낱말을 듣고(소리를 못 내면 그림 보기일 때만 읽고) 셋 중 찾는다. 틀리면 다시 고른다.
 * 맞히면 오늘 하루 다시 반짝인다 — 기기 표시만. 첫 답만 recall(다시 떠올리기 입구)로 보내 서버가 판정해 다시 만나기 증거로 남긴다:
 * true → 전시물이 다시 밝아지며 「기억 기록」(onRecorded), false → 다정한 재도전(벌칙 없음), null(입구 없음·거절) → 기기 연출만.
 */
type RecallResult = 'remembered' | 'retry' | 'none' | null
function ReviveDetail({ hall, word, say, recall, onRevived, onRecorded, onOpen, onClose }: { hall: MuseumHall; word: string; say: ((word: string) => void) | null; recall: PlayRecall | null; onRevived: (word: string) => void; onRecorded: (word: string) => void; onOpen: () => void; onClose: () => void }) {
  const question = useMemo(() => reviveQuestion(hall, word), [hall, word])
  const [wrong, setWrong] = useState<string[]>([])
  const [solved, setSolved] = useState(false)
  // 첫 답 기록 결과: null = 아직 답하지 않음(또는 기다리는 중)
  const [record, setRecord] = useState<RecallResult>(null)
  const answered = useRef(false)
  const live = useRef<string | null>(word)
  useEffect(() => {
    setWrong([]); setSolved(false); setRecord(null); answered.current = false; live.current = word
    return () => { live.current = null }
  }, [word])
  const pictureOnly = !!question && question.choices.every(choice => !!PLAY_WORDS[choice])
  const mode = !question ? null : say ? 'listen' : pictureOnly ? 'read' : null
  // 열 때 한 번 들려준다(다시 그려도 되풀이하지 않는다)
  useEffect(() => { if (mode === 'listen' && say) say(word) }, [mode, say, word])
  /** 첫 답만 보낸다(다시 고른 답은 보내지 않는다). 결과가 오기 전에 패를 닫아도 전시물 불은 켜고, 패 문구만 버린다. */
  const sendFirst = (choice: string) => {
    if (answered.current || !question) return
    answered.current = true
    if (!recall) { setRecord('none'); return }
    const target = word
    void recall(word, choice, question.choices).then(result => {
      if (result === true) onRecorded(target)
      if (live.current !== target) return
      setRecord(result === true ? 'remembered' : result === false ? 'retry' : 'none')
    }, () => { if (live.current === target) setRecord('none') })
  }
  const pick = (choice: string) => {
    if (solved) return
    sendFirst(choice)
    if (choice === word) { setSolved(true); sfx('chime'); onRevived(word) }
    else { setWrong(list => list.includes(choice) ? list : [...list, choice]); sfx('tap') }
  }
  return <div className="play-museum-detail play-museum-revive" role="region" aria-label="빛이 바랜 전시물 다시 만나기" data-record={record ?? undefined}>
    <div className="play-museum-detail-head">
      <p className="play-museum-revive-title break-keep"><b>빛이 바랜 전시물</b>{mode === 'listen'
        ? '오랜만이라 흐려졌을 뿐, 전시물은 그대로예요. 소리를 듣고 이 진열품을 찾아 주면 다시 반짝여요.'
        : mode === 'read'
          ? '오랜만이라 흐려졌을 뿐, 전시물은 그대로예요. 낱말을 읽고 맞는 그림을 찾아 주면 다시 반짝여요.'
          : '오랜만이라 흐려졌을 뿐, 전시물은 그대로예요. 놀이에서 이 낱말을 다시 만나면 반짝여요.'}</p>
      {mode === 'listen' && say && <button type="button" className="play-museum-listen break-keep" onClick={() => say(word)}><Volume2 size={20} aria-hidden="true" /> 다시 듣기</button>}
      <button type="button" className="play-museum-close break-keep" onClick={onClose}>닫기</button>
    </div>
    {mode === 'read' && <p className="play-museum-revive-word" lang="en">{word}</p>}
    {question && mode && <div className="play-museum-tour-choices">
      {question.choices.map((choice, index) => {
        const state = solved && choice === word ? 'right' : wrong.includes(choice) ? 'wrong' : undefined
        const label = pictureOnly ? `${index + 1}번 그림 ${PLAY_WORDS[choice]?.ko ?? ''}`.trim() : choice
        return <button key={choice} type="button" data-choice={choice} data-state={state} aria-label={label} disabled={solved && choice !== word} onClick={() => pick(choice)}>
          <SpecimenArt word={choice} size={88} />
          {!pictureOnly && <span className="sr-only" lang="en">{choice}</span>}
        </button>
      })}
    </div>}
    <p className="play-museum-feedback break-keep" role="status">{solved
      ? <>{record === 'remembered' ? '기억하고 있었네요! ' : '다시 반짝여요! '}<b lang="en">{word}</b> — 오늘 하루 불이 켜져 있어요.</>
      : wrong.length ? (record === 'retry' ? '괜찮아요, 전시물은 그대로예요. 한 번 더 들어 보고 골라 봐요.' : '다시 들어 보고 골라 봐요.') : ''}</p>
    {(record === 'remembered' || record === 'retry') && <p className="play-museum-record break-keep" data-record={record}>
      <span className="play-museum-recorded">{record === 'remembered' ? '기억 기록' : '기록됨'}</span>
      {record === 'remembered' ? '첫 답이 다시 만나기 기록에 남았어요.' : '첫 답을 다시 만나기 기록에 남겼어요. 틀려도 잃는 건 없어요.'}
    </p>}
    {solved && <div className="play-museum-tour-actions"><button type="button" className="break-keep" data-primary onClick={onOpen}>진열품 살펴보기</button></div>}
    {(!recall || record === 'none') && <p className="play-museum-tour-note break-keep">연습이라 성장 기록·금화에는 들어가지 않아요.</p>}
  </div>
}

/** 진열품 살펴보기: 듣기 + 예문 + 고르기 한 문제(되짚기 연습 — 성장·숙달에 넣지 않는다) */
function ExhibitDetail({ hall, word, pool, say, canSpeak, onClose }: { hall: MuseumHallId; word: string; pool: readonly string[]; say: ((word: string) => void) | null; canSpeak: boolean; onClose: () => void }) {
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
    <ExhibitSentence word={word} canSpeak={canSpeak} />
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
 * 문장 속 낱말 찾기(기증 의식 안 · 한 문제): 관장 부엉이가 들려준 예문을 낱말 조각으로 늘어놓고, 진열품 그림이 가리키는
 * 낱말 조각을 고른다. 틀리면 다시 고른다. 연습이다 — 기록을 남기지 않는다.
 */
function SentenceFind({ check, canSpeak }: { check: SentenceCheck; canSpeak: boolean }) {
  const [wrong, setWrong] = useState<number[]>([])
  const [found, setFound] = useState(false)
  const cue = PLAY_WORDS[check.word]?.ko ?? specimenCaption(check.word) ?? check.word
  const pick = (index: number) => {
    if (found) return
    if (index === check.answer) { setFound(true); sfx('chime') }
    else { setWrong(list => list.includes(index) ? list : [...list, index]); sfx('tap') }
  }
  return <div className="play-museum-find" role="group" aria-label="문장 속 낱말 찾기" data-found={found || undefined}>
    <div className="play-museum-find-ask">
      <span className="play-museum-find-cue" role="img" aria-label={cue}><SpecimenArt word={check.word} size={48} /></span>
      <p className="break-keep">문장에서 이 진열품 낱말을 찾아 눌러요</p>
      {canSpeak && <button type="button" className="play-museum-listen break-keep" onClick={() => speakEnglish(check.sentence)}><Volume2 size={20} aria-hidden="true" /> 문장 듣기</button>}
    </div>
    <div className="play-museum-find-tokens" lang="en">
      {check.tokens.map((token, index) => <button key={`${index}-${token}`} type="button" data-token={index} data-state={found && index === check.answer ? 'right' : wrong.includes(index) ? 'wrong' : undefined} disabled={found && index !== check.answer} onClick={() => pick(index)}>{token}</button>)}
    </div>
    <p className="play-museum-feedback break-keep" role="status">{found ? <>찾았어요! <b lang="en">{check.tokens[check.answer].replace(/[^A-Za-z']/g, '')}</b></> : wrong.length ? '그림을 다시 보고 찾아봐요.' : ''}</p>
  </div>
}

/**
 * 기증 의식: 낱말이 새로 「기억」이 되어 박물관에 들어오면 관장 부엉이가 그 낱말과 영어 한마디를 들려준다(en-US 한 문장).
 * 한꺼번에 많이 들어오면 앞 3개만 기증 카드로 보이고 나머지는 「외 n개」로 알린다.
 * 직접 기증: 아이가 카드를 집어 빈 받침대로 끌어 놓아야(또는 카드 → 받침대 차례로 눌러야 · 키보드도 같다) 진열이 확정된다.
 * 놓는 순간 유리 덮개가 내려오고 조명이 켜지며 그 낱말을 들려준다. 보이는 카드를 다 놓으면 「외 n개」도 함께 진열된다.
 * 음성을 쓸 수 있으면 「따라 말해 봐요」와 「다시 듣기」를 보이고, 없으면 글로만. 따라 말하기는 녹음·채점하지 않는다.
 */
type CardDrag = { word: string; x: number; y: number; dx: number; dy: number; moved: boolean; over: number | null }
function DonationCeremony({ words, placed, canSpeak, counted, say, onPlace, onDone }: { words: string[]; placed: readonly string[]; canSpeak: boolean; counted: boolean; say: (word: string) => void; onPlace: (word: string) => void; onDone: () => void }) {
  const speech = donationSpeech(words)
  const check = donationCheck(words)
  const { shown, more } = donationBatch(words)
  // 기증 한마디 뒤에 예문 한 줄을 이어서(speakEnglish 는 앞 소리를 끊으므로 한 번에 말한다)
  const en = speech ? (check ? `${speech.en} ${check.sentence}` : speech.en) : ''
  // 묶음이 바뀔 때만 말한다(다시 그려도 되풀이하지 않는다)
  useEffect(() => { if (canSpeak && en) speakEnglish(en) }, [canSpeak, en])
  // 받침대마다 놓인 낱말(이미 놓은 낱말은 제자리에서 시작)
  const [seats, setSeats] = useState<(string | null)[]>(() => shown.map(word => placed.includes(word) ? word : null))
  const [held, setHeld] = useState<string | null>(null)
  const [drag, setDrag] = useState<CardDrag | null>(null)
  const [landed, setLanded] = useState<string | null>(null)
  const [nudge, setNudge] = useState(false)
  const stands = useRef<(HTMLLIElement | null)[]>([])
  const gesture = useRef<CardDrag | null>(null)
  const swallow = useRef(false)
  if (!speech) return null
  const waiting = shown.filter(word => !seats.includes(word))
  const allPlaced = waiting.length === 0
  const rects = () => seats.map((seat, index) => {
    const el = stands.current[index]
    if (seat || !el) return null
    const box = el.getBoundingClientRect()
    return { left: box.left, top: box.top, right: box.right, bottom: box.bottom }
  })
  const place = (word: string, index: number) => {
    if (seats[index] || seats.includes(word)) return
    setSeats(list => list.map((seat, at) => at === index ? word : seat))
    setHeld(null); setNudge(false); setLanded(word)
    sfx('chime'); say(word)
    onPlace(word)
  }
  const cardDown = (word: string, event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    swallow.current = false
    gesture.current = { word, x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: false, over: null }
    try { event.currentTarget.setPointerCapture?.(event.pointerId) } catch { /* 잡기 불가: 손가락이 카드 밖으로 나가면 끌기가 끝난다 */ }
  }
  const cardMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current
    if (!g) return
    const dx = event.clientX - g.x, dy = event.clientY - g.y
    if (!g.moved && Math.hypot(dx, dy) < 8) return
    if (!g.moved) sfx('lift')
    const next = { ...g, dx, dy, moved: true, over: dropTarget(event.clientX, event.clientY, rects()) }
    gesture.current = next
    setDrag(next); setHeld(g.word)
  }
  const cardUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current
    gesture.current = null
    if (!g || !g.moved) return
    swallow.current = true
    setDrag(null)
    const at = dropTarget(event.clientX, event.clientY, rects())
    if (at !== null) place(g.word, at)
    else sfx('back')
  }
  const cardCancel = () => { gesture.current = null; setDrag(null) }
  const cardClick = (word: string, event: ReactMouseEvent<HTMLButtonElement>) => {
    // 끌기 뒤에 따라오는 포인터 클릭은 무시한다(키보드 Enter·Space 는 detail 0 이라 늘 받는다)
    const skip = swallow.current
    swallow.current = false
    if (skip && event.detail !== 0) return
    setNudge(false)
    if (held === word) { setHeld(null); return }
    setHeld(word); say(word)
  }
  const standClick = (index: number) => {
    if (held) place(held, index)
    else setNudge(true)
  }
  const status = allPlaced
    ? `모두 진열했어요!${more > 0 ? ` 외 ${more}개 낱말도 관장 부엉이가 받침대에 놓았어요.` : ''}`
    : held ? `${held} 카드를 들었어요. 빈 받침대에 놓아요.`
      : landed ? `${landed} 진열 완료! 유리 덮개가 내려왔어요. 남은 카드 ${waiting.length}장`
        : nudge ? '먼저 기증 카드를 눌러 집어요.' : '카드를 집어 빈 받침대로 끌어 놓아요. 카드를 누르고 받침대를 눌러도 돼요.'
  return <div className="play-museum-ritual" role="region" aria-label="새 낱말 기증" data-count={shown.length} data-done={allPlaced || undefined} data-dragging={drag ? '' : undefined}>
    <span className="play-museum-ritual-spot" aria-hidden="true" />
    <p className="play-museum-ritual-title break-keep">{counted ? '새 받침대에 불이 켜졌어요' : '새 진열품 기증'} <small>낱말 {words.length}개</small></p>
    <div className="play-museum-ritual-curator">
      <MuseumOwl size={72} talking />
      <p className="play-museum-ritual-bubble"><b className="break-keep">관장 부엉이</b><strong lang="en">{speech.en}</strong><small className="break-keep">{speech.ko}</small></p>
    </div>
    {waiting.length > 0 && <ul className="play-museum-ritual-gifts" aria-label="기증 카드">
      {waiting.map((word, index) => {
        const caption = specimenCaption(word)
        const moving = drag?.word === word && drag.moved
        const style: CSSProperties = moving ? { ['--dx' as string]: `${drag.dx}px`, ['--dy' as string]: `${drag.dy}px` } : { animationDelay: `${index * 180}ms` }
        return <li key={word} className="play-museum-ritual-gift" data-held={held === word || undefined} data-drag={moving || undefined} style={style}>
          <button type="button" aria-pressed={held === word} aria-label={`${word}${caption ? ` ${caption}` : ''} 기증 카드 — 집어서 빈 받침대에 놓기`}
            onPointerDown={event => cardDown(word, event)} onPointerMove={cardMove} onPointerUp={cardUp} onPointerCancel={cardCancel} onClick={event => cardClick(word, event)}>
            <span className="play-museum-ritual-art"><SpecimenArt word={word} size={88} /></span>
            <span className="play-museum-ritual-word"><strong lang="en">{word}</strong>{caption && <small className="break-keep">{caption}</small>}</span>
          </button>
        </li>
      })}
    </ul>}
    <ul className="play-museum-ritual-stands" aria-label="빈 받침대">
      {seats.map((seat, index) => {
        const caption = seat ? specimenCaption(seat) : null
        return <li key={index} ref={node => { stands.current[index] = node }} className="play-museum-ritual-stand" data-filled={seat ? '' : undefined} data-over={drag?.over === index || undefined} data-landed={(!!seat && seat === landed) || undefined} data-ready={(!seat && !!held) || undefined}>
          {seat
            ? <span className="play-museum-ritual-placed">
              <span className="play-museum-ritual-beam" aria-hidden="true" />
              <span className="play-museum-ritual-art"><SpecimenArt word={seat} size={88} /><span className="play-museum-glass" aria-hidden="true" /></span>
              <span className="play-museum-ritual-plinth" aria-hidden="true" />
              <span className="play-museum-ritual-word"><strong lang="en">{seat}</strong>{caption && <small className="break-keep">{caption}</small>}</span>
            </span>
            : <button type="button" className="play-museum-ritual-slot" aria-label={held ? `${held} 카드를 ${index + 1}번 빈 받침대에 놓기` : `${index + 1}번 빈 받침대 — 먼저 카드를 골라요`} onClick={() => standClick(index)}>
              <span className="play-museum-ritual-hole" aria-hidden="true" />
              <span className="play-museum-ritual-plinth" aria-hidden="true" />
              <small className="break-keep">빈 받침대</small>
            </button>}
        </li>
      })}
    </ul>
    {more > 0 && <p className="play-museum-ritual-more break-keep">{allPlaced ? `외 ${more}개 낱말도 전시실에 놓였어요` : `외 ${more}개 낱말은 카드를 다 놓으면 함께 진열돼요`}</p>}
    <p className="play-museum-ritual-guide break-keep" role="status">{status}</p>
    {allPlaced && check && <SentenceFind key={check.sentence} check={check} canSpeak={canSpeak} />}
    {allPlaced && canSpeak && <p className="play-museum-ritual-say break-keep" role="status"><Mic size={20} aria-hidden="true" /> 따라 말해 봐요: <b lang="en">{shown.join(', ')}</b></p>}
    <div className="play-museum-ritual-actions">
      {canSpeak && <button type="button" className="break-keep" onClick={() => speakEnglish(en)}><Volume2 size={20} aria-hidden="true" /> 다시 듣기</button>}
      {allPlaced
        ? <button type="button" className="break-keep" data-primary onClick={onDone}>전시실 둘러보기</button>
        : <button type="button" className="break-keep" onClick={onDone}>나중에 놓기</button>}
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

/**
 * 관장 부엉이 자리: 완성한 전시실은 영어 해설 + 듣기 + 관람 투어, 아직이면 완성하면 무엇이 열리는지 알려 준다.
 * 칸은 다 찼지만 기증 카드가 기다리면(claimed 아님) 완성 대신 「카드 n장을 놓으면」을 알리고 의식으로 가는 단추를 단다.
 */
function CuratorDesk({ hall, counted, claimed, awaiting, canSpeak, tourReady, onTour, onAwait }: { hall: MuseumHall; counted: boolean; claimed: boolean; awaiting: number; canSpeak: boolean; tourReady: boolean; onTour: () => void; onAwait: (() => void) | null }) {
  const line = curatorLine(hall.id)
  // 수 방식: 어떤 낱말인지 모르므로 완성을 주장하지 않고, 켜진 받침대 수만 알린다
  if (counted) return <div className="play-museum-curator" data-state="counted">
    <MuseumOwl size={64} />
    <p className="break-keep"><b>관장 부엉이</b> 켜진 받침대 {hall.filled}/{hall.slots.length}</p>
  </div>
  if (hall.complete && !claimed) return <div className="play-museum-curator" data-state="awaiting">
    <MuseumOwl size={64} />
    <p className="break-keep"><b>관장 부엉이</b> {awaiting > 0 ? `기증 카드 ${awaiting}장을` : '기증 카드를'} 받침대에 놓으면 이 전시실이 완성돼요. 그때 영어로 소개하고 관람 투어를 열어 줄게요.</p>
    {awaiting > 0 && onAwait && <div className="play-museum-curator-actions"><button type="button" className="break-keep" data-primary onClick={onAwait}><Sparkles size={20} aria-hidden="true" /> 기증 카드 놓기</button></div>}
  </div>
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

/** 동료가 따라 하는 몸짓(낱말 · 동작 · 다시 그릴 때마다 동작을 처음부터) */
type BuddyAct = { word: string; move: WordAct | null; n: number }

/**
 * 동료와 관람: 함께하는 동료가 전시실 바닥에 서 있다가, 진열품을 누르면 그 낱말 몸짓(wordAct · 재주 표 동작)을 따라 한다.
 * 몸짓 표에 없는 낱말은 고개를 갸웃하며 같이 구경한다. 반응만 — 성장·금화·숙달에 넣지 않는다.
 * 빛이 바랜 전시물은 낱말을 감춰 두므로 되찾기 전에는 따라 하지 않는다(정답을 알려 주지 않는다).
 */
function MuseumBuddy({ companion, act }: { companion: CompanionState; act: BuddyAct | null }) {
  const name = companion.companion.name
  const subject = `${name}${josa(name, '이', '가')}`
  const ko = act ? PLAY_WORDS[act.word]?.ko ?? specimenCaption(act.word) ?? act.word : ''
  const shout = act ? `${act.word[0].toUpperCase()}${act.word.slice(1)}!` : ''
  return <div className="play-museum-buddy" data-act={act ? act.move?.action ?? 'look' : undefined}>
    <span className="play-museum-buddy-body" key={act?.n ?? 0} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/kids/${companion.companion.art}-${companion.stage}.webp`} alt="" draggable={false} />
    </span>
    <p className="play-museum-buddy-say" role="status" key={`say-${act?.n ?? 0}`}>
      {act?.move
        ? <><b lang="en">{act.move.phrase.en}</b><small className="break-keep">{subject} 「{ko}」 흉내를 내요</small></>
        : act
          ? <><b lang="en">{shout}</b><small className="break-keep">{subject} 진열품을 같이 구경해요</small></>
          : <small className="break-keep">{subject} 함께 관람해요. 진열품을 누르면 따라 해요</small>}
    </p>
  </div>
}

/**
 * 낱말 목록은 growth.learnedWords(누적) · growth.knownWords(지금 기억)에서 읽는다. knownWords prop 은 하위 호환(넘기면 지금 기억 목록으로 쓴다).
 * 목록이 하나도 없으면 기억한 낱말 수만큼 칸만 켠다. today: 서울 기준 날짜 칸(seoulDay) — 생략하면 화면에서 한 번 읽는다.
 * companion: 함께하는 동료(선택). 넘기면 전시실 바닥에 서서 진열품 낱말 몸짓을 따라 한다. 없으면 동료 없이 예전 그대로.
 */
export function PlayMuseum({ growth, childId, knownWords = null, today, companion = null }: { growth: PlayGrowth; childId?: string; knownWords?: readonly string[] | null; today?: number; companion?: CompanionState | null }) {
  // 이 기기의 기증 기록(예전에 기억해 전시한 낱말)도 진열에 남긴다 — 읽기 전에는 의식을 열지 않는다
  const [kept, setKept] = useState<string[] | null>(null)
  const [day, setDay] = useState<number | null>(today ?? null)
  const [revived, setRevived] = useState<string[]>([])
  const [reviving, setReviving] = useState<string | null>(null)
  useEffect(() => { setKept(childId ? readDonated(childId) ?? [] : null) }, [childId])
  useEffect(() => { setDay(today ?? seoulDay(new Date())) }, [today])
  useEffect(() => { setRevived(childId && day !== null ? readRevived(childId, day) : []) }, [childId, day])
  const museum = useMemo(() => buildMuseum(growth, knownWords, kept), [growth, knownWords, kept])
  const [hall, setHall] = useState<MuseumHallId>('animal')
  const [reveal, setReveal] = useState<string[]>([])
  const [ritual, setRitual] = useState(false)
  const [gifts, setGifts] = useState<string[]>([])
  const [ceremony, setCeremony] = useState<MuseumHallId[]>([])
  const [pick, setPick] = useState<string | null>(null)
  const [tour, setTour] = useState<MuseumHallId | null>(null)
  const [edges, setEdges] = useState({ start: false, end: false })
  // 되살리기 첫 답이 서버에 「기억」으로 기록된 전시물(이 화면에서 다시 밝아지는 연출)
  const [relit, setRelit] = useState<string[]>([])
  // 직접 기증: 아이가 받침대에 놓은 낱말(놓기 전에는 진열 확정 전 · 기증 기록을 쓰지 않는다)
  const [placed, setPlaced] = useState<string[]>([])
  // 기증 기록을 한 번 읽어 기다리는 카드를 알기 전에는 「완성」을 보이지 않는다(카드가 기다리는 전시실을 잠깐이라도 완성으로 보이지 않게)
  const [primed, setPrimed] = useState(false)
  // 이 화면에서 이미 의식에 올린 낱말(같은 성장 값으로 다시 그려도 의식을 다시 열지 않는다)
  const offered = useRef<Set<string>>(new Set())
  const ritualBox = useRef<HTMLDivElement | null>(null)
  // 걷는 관람: 옮겨 간 방향(문 지나가는 전환) · 끄는 동안 당긴 거리
  const [walk, setWalk] = useState<{ dir: 'next' | 'prev'; n: number } | null>(null)
  const [pull, setPull] = useState(0)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null)
  const swiped = useRef(false)
  const [buddyAct, setBuddyAct] = useState<BuddyAct | null>(null)
  const recall = usePlayRecall()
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
    if (!childId || kept === null) return
    const seen = readSeen(childId)
    const fresh = newlyFilled(museum, seen)
    // 낱말 방식: 새로 「기억」이 된 낱말(이 기기에서 아직 받침대에 놓지 않은 것)만 기증 의식에. 문턱 방식: 새로 켠 주제 칸의 낱말을 그대로 보인다.
    const stored = museum.mode === 'words' ? readDonated(childId) : []
    const donated = museum.mode === 'words' ? stored ?? donatedFromSeenSlots(museum, seen) : []
    const freshSet = new Set(fresh)
    const arrived = museum.mode === 'words'
      ? newlyDonated(museum, donated)
      : museum.halls.flatMap(item => item.slots.filter(slot => freshSet.has(slot.id) && slot.word).map(slot => slot.word))
    // 기증 카드가 기다리는 전시실은 아직 완성이 아니다 — 카드를 모두 놓은 뒤(아래 놓기 효과)에 완성 의식을 연다
    const done = newlyCompleted(museum, seen, museum.mode === 'words' ? arrived : [])
    const novel = arrived.filter(word => !offered.current.has(word))
    setPrimed(true)
    if (!fresh.length && !done.length && !novel.length) return
    // 기증 기록이 없는 예전 기기: 본 칸에서 얻은 출발점을 먼저 남긴다(아직 놓지 않은 낱말이 본 칸 기록에 묻히지 않게)
    if (museum.mode === 'words' && stored === null && novel.length) writeDonated(childId, compactDonated(donated))
    setReveal(fresh)
    if (novel.length) {
      for (const word of arrived) offered.current.add(word)
      setGifts(arrived); setPlaced([]); setRitual(true)
    }
    // 이미 줄 선 완성 의식(카드를 놓아 열린 것)을 지우지 않고 뒤에 잇는다 — 완성 기록은 이미 남았으므로 지우면 영영 못 본다
    if (done.length) setCeremony(list => [...list, ...done.filter(id => !list.includes(id))])
    const first = done[0] ?? (novel[0] ? hallOfWord(novel[0]) : null) ?? museum.halls.find(item => item.slots.some(slot => freshSet.has(slot.id)))?.id
    if (first) setHall(first)
    sfx(novel.length ? 'gift' : 'chime')
    const sizes = new Map(museum.halls.map(item => [item.id, item.slots.length]))
    writeSeen(childId, compactSeen(museum, markSeen(seen, [...fresh, ...done.map(id => hallSeenId(id, sizes.get(id)))])))
    // 기증 기록은 아이가 카드를 받침대에 놓을 때 쓴다(placeGift)
  }, [childId, museum, kept])
  useEffect(() => {
    // 기증 카드를 놓아 마지막 카드까지 진열되면 그 전시실 완성을 그때 판정한다(완성 기록은 전시실마다 한 번 — 본 칸 기록의 hall: id)
    if (!childId || kept === null || museum.mode !== 'words' || !placed.length) return
    const seen = readSeen(childId)
    const donated = readDonated(childId) ?? donatedFromSeenSlots(museum, seen)
    // 저장이 안 되는 기기도 이 화면에서 놓은 카드는 놓은 것으로 친다
    const waiting = newlyDonated(museum, donated).filter(word => !placed.includes(word))
    const done = newlyCompleted(museum, seen, waiting)
    if (!done.length) return
    setCeremony(list => [...list, ...done.filter(id => !list.includes(id))])
    setHall(done[0])
    const sizes = new Map(museum.halls.map(item => [item.id, item.slots.length]))
    writeSeen(childId, compactSeen(museum, markSeen(seen, done.map(id => hallSeenId(id, sizes.get(id))))))
  }, [childId, museum, kept, placed])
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
  // 기다리는 기증 카드(새로 기억했지만 아직 받침대에 놓지 않은 낱말 — 「나중에 놓기」로 닫은 카드 포함)
  const waiting = museum.mode === 'words' ? gifts.filter(word => !placed.includes(word)) : []
  const pendingSet = new Set(waiting)
  // 「완성」 주장: 낱말 방식 · 모든 칸이 찼고 · 그 전시실에 기다리는 카드가 없을 때만
  const claim = (item: MuseumHall) => (primed || museum.mode !== 'words') && hallClaimable(museum, item, waiting)
  const freshSlots = museum.halls.flatMap(item => item.slots.filter(slot => reveal.includes(slot.id) && !pendingSet.has(slot.word)))
  const ritualOn = ritual && gifts.length > 0
  const crowned = ritualOn ? undefined : museum.halls.find(item => item.id === ceremony[0] && claim(item))
  useEffect(() => {
    // 전시실 완성 의식: 관장 부엉이가 영어 한 문장으로 해설한다(음성을 못 쓰는 기기는 글로만)
    if (crowned && canSpeak) speakEnglish(curatorLine(crowned.id).en)
  }, [crowned, canSpeak])
  if (!childId) return null
  const current = museum.halls.find(item => item.id === hall) ?? museum.halls[0]
  const badges = { done: museum.halls.filter(claim).length, total: museum.halls.length }
  const opened = openHalls(museum)
  const preview = museumPreview(museum)
  const goal = museumGoal(museum, current.id, waiting)
  const picked = current.slots.find(slot => slot.id === pick && slot.filled && slot.word)
  const pool = current.slots.filter(slot => slot.filled).map(slot => slot.word)
  const layout = hallColumns(current)
  const shown = current.slots.slice(0, layout.visible)
  const hidden = current.slots.length - shown.length
  const grid = { ['--cols' as string]: layout.cols, ['--cols-wide' as string]: layout.wide } as CSSProperties
  const currentClaimed = claim(current)
  const currentAwaiting = hallAwaiting(current, waiting)
  const questions = currentClaimed ? museumTour(current) : []
  const tourReady = questions.length === 3 && questions.every(item => !!PLAY_WORDS[item.word]?.audio || canSpeak)
  const touring = tour === current.id && tourReady
  const route = hallNeighbors(opened, current.id)
  const go = (id: MuseumHallId) => {
    const dir = walkDirection(opened, current.id, id)
    if (dir) setWalk(prev => ({ dir, n: (prev?.n ?? 0) + 1 }))
    setHall(id); setPick(null); setReviving(null); setTour(null); setBuddyAct(null)
  }
  // 걷는 관람: 전시실을 좌우로 끌어 앞·뒤 전시실로(세로 스크롤은 그대로 · 이전/다음 문 단추도 그대로)
  const hallDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    swiped.current = false
    swipe.current = { x: event.clientX, y: event.clientY, id: event.pointerId }
  }
  const hallMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipe.current
    if (!start || start.id !== event.pointerId) return
    const dx = event.clientX - start.x, dy = event.clientY - start.y
    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) setPull(Math.max(-120, Math.min(120, dx)))
  }
  const hallUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipe.current
    swipe.current = null
    setPull(0)
    if (!start || start.id !== event.pointerId) return
    const step = swipeStep(event.clientX - start.x, event.clientY - start.y)
    if (!step) return
    // 끌기 뒤에 따라오는 클릭이 진열품을 열지 않게
    swiped.current = true
    const target = step === 1 ? route.next : route.prev
    if (target) { go(target.id); sfx('swish') }
    else sfx('tap')
  }
  const hallCancel = () => { swipe.current = null; setPull(0) }
  const hallClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    const skip = swiped.current
    swiped.current = false
    if (skip && event.detail !== 0) { event.preventDefault(); event.stopPropagation() }
  }
  const pullTarget = pull < 0 ? route.next : pull > 0 ? route.prev : null
  const scrollStrip = (dir: 1 | -1) => {
    const el = strip.current
    if (!el) return
    try { el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: reducedMotion() ? 'auto' : 'smooth' }) } catch { el.scrollLeft += dir * el.clientWidth * 0.7 }
  }
  const sayWord = PLAY_WORDS[picked?.word ?? '']?.audio || canSpeak ? say : null
  const revivedSet = new Set(revived)
  const isFaded = (slot: MuseumSlot) => !!slot.dim && !revivedSet.has(slot.word)
  const fadedHere = current.slots.filter(isFaded).length
  // 함께하는 동료(원화가 있고 알에서 나온 동료만 바닥에 선다)
  const pal = companion && companion.companion.hasArt && companion.stage > 0 ? companion : null
  const mimic = (word: string) => {
    if (!pal || !word) return
    setBuddyAct(prev => ({ word, move: wordAct(word, pal.companion.id), n: (prev?.n ?? 0) + 1 }))
  }
  const openRitual = () => {
    setRitual(true)
    try { ritualBox.current?.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }) } catch { /* 스크롤 불가: 의식은 맨 위에 열린다 */ }
  }
  const placeGift = (word: string) => {
    const step = donationPlaced(gifts, placed, word)
    setPlaced(step.placed)
    if (childId && museum.mode === 'words' && step.record.length) writeDonated(childId, compactDonated(markSeen(readDonated(childId) ?? [], step.record)))
  }
  const pickSlot = (slot: MuseumSlot) => {
    if (pendingSet.has(slot.word)) { openRitual(); return }
    const closing = pick === slot.id
    setPick(closing ? null : slot.id)
    setReviving(!closing && isFaded(slot) ? slot.id : null)
    if (!closing && !isFaded(slot)) mimic(slot.word)
  }
  const revive = (word: string) => {
    const next = reviveWord(revived, word)
    setRevived(next)
    if (childId && day !== null) writeRevived(childId, day, next)
    mimic(word)
  }
  const recorded = (word: string) => setRelit(list => list.includes(word) ? list : [...list, word])
  const fadedOrder = new Map(current.slots.filter(slot => slot.dim).map((slot, index) => [slot.id, index + 1]))
  const counted = museum.mode === 'count'
  return <section className="play-museum" aria-labelledby="play-museum-title" data-mode={museum.mode}>
    {/* 제목은 이름만 — 먼 전체 수는 가까운 목표 아래 작은 보조 줄로(목표 기울기: 가까운 수가 주인공) */}
    <h3 id="play-museum-title" className="break-keep"><Landmark size={18} aria-hidden="true" /> 낱말 박물관</h3>
    {goal && <div className="play-museum-goal" data-kind={goal.kind} data-hall={goal.hall.id} data-current={goal.current || undefined}>
      <span className="play-museum-goal-icon" aria-hidden="true">{goal.kind === 'locked' ? <Lock size={24} /> : <Sparkles size={24} />}</span>
      <p className="play-museum-goal-line break-keep"><small>가까운 목표</small><strong>{goalLine(goal, counted)}</strong></p>
      {goal.kind === 'fill' && <span className="play-museum-goal-bar" aria-hidden="true"><span style={{ width: `${(goal.hall.filled / goal.hall.slots.length) * 100}%` }} /></span>}
      {goal.kind === 'fill' && !goal.current && <button type="button" className="break-keep" onClick={() => go(goal.hall.id)}>{goal.hall.name} 가 보기 <ChevronRight size={20} aria-hidden="true" /></button>}
      {goal.kind === 'donate' && !ritualOn && <button type="button" className="break-keep" onClick={() => { if (!goal.current) go(goal.hall.id); openRitual() }}>기증 카드 놓기 <ChevronRight size={20} aria-hidden="true" /></button>}
    </div>}
    <p className="play-museum-counter break-keep">{counted ? `켜진 받침대 ${museum.donated}/${museum.total}` : `기증 ${museum.donated}/${museum.total} · 완성 ${badges.done}/${badges.total}`}</p>
    <div className="play-museum-meter" role="progressbar" aria-label="기증한 낱말" aria-valuemin={0} aria-valuemax={museum.total} aria-valuenow={museum.donated}>
      <span style={{ width: `${(museum.donated / museum.total) * 100}%` }} />
    </div>
    <div ref={ritualBox} className="play-museum-ritual-box">
      {ritualOn && <DonationCeremony key={gifts.join(' ')} words={gifts} placed={placed} canSpeak={canSpeak} counted={museum.mode === 'count'} say={say} onPlace={placeGift} onDone={() => setRitual(false)} />}
      {!ritualOn && pendingSet.size > 0 && <button type="button" className="play-museum-await break-keep" onClick={openRitual}><Sparkles size={20} aria-hidden="true" /> 기증 카드 {pendingSet.size}장이 기다려요 — 받침대에 놓기</button>}
    </div>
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
        {opened.map(item => {
          const done = claim(item)
          return <button key={item.id} ref={node => { if (node) tabs.current.set(item.id, node); else tabs.current.delete(item.id) }} type="button" role="tab" aria-selected={current.id === item.id} data-hall={item.id} data-done={done || undefined} onClick={() => go(item.id)} className="break-keep">
            {done && <Award size={16} aria-hidden="true" />}{item.name} <small>{done ? '완성' : `${item.filled}/${item.slots.length}`}</small>
          </button>
        })}
        {preview?.kind === 'locked' && <span className="play-museum-tab-locked break-keep" aria-hidden="true"><Lock size={16} /> {preview.hall.name}</span>}
      </div>
      {edges.end && <button type="button" className="play-museum-more" data-dir="end" aria-label="전시실 칩 더 보기" onClick={() => scrollStrip(1)}><ChevronRight size={24} aria-hidden="true" /></button>}
    </div>
    <div className="play-museum-hall" data-hall={current.id} data-kind={current.kind} data-wing={wingTheme(museum.halls, current)} data-walk={walk?.dir} data-pull={pull ? (pull < 0 ? 'next' : 'prev') : undefined} role="tabpanel" aria-label={current.name}
      style={{ ['--pull' as string]: `${pull}px` }} onPointerDown={hallDown} onPointerMove={hallMove} onPointerUp={hallUp} onPointerCancel={hallCancel} onPointerLeave={hallCancel} onClickCapture={hallClick}>
      <div className="play-museum-wall" aria-hidden="true" />
      <div className="play-museum-lights" aria-hidden="true"><i /><i /><i /></div>
      <div className="play-museum-floor" aria-hidden="true" />
      {walk && <span key={walk.n} className="play-museum-door" data-dir={walk.dir} aria-hidden="true"><i /><i /></span>}
      {pullTarget && <span className="play-museum-pull break-keep" data-dir={pull < 0 ? 'next' : 'prev'} aria-hidden="true">{pull < 0 ? <>{pullTarget.name} <ChevronRight size={20} /></> : <><ChevronLeft size={20} /> {pullTarget.name}</>}</span>}
      <p className="play-museum-sign break-keep" aria-hidden="true">{current.name}</p>
      <ul key={current.id} className="play-museum-cases" style={grid}>
        {shown.map((slot, index) => {
          const fresh = reveal.includes(slot.id)
          const delay = fresh ? { animationDelay: `${Math.min(index, 12) * 120}ms` } : undefined
          return <ExhibitCase key={slot.id} slot={slot} order={fadedOrder.get(slot.id) ?? 0} fresh={fresh} faded={isFaded(slot)} revived={!!slot.dim && revivedSet.has(slot.word)} relit={!!slot.word && relit.includes(slot.word)} pending={!!slot.word && pendingSet.has(slot.word)} delay={delay} active={pick === slot.id} onPick={() => pickSlot(slot)} />
        })}
      </ul>
      {pal && <MuseumBuddy companion={pal} act={buddyAct} />}
      {hidden > 0 && <p className="play-museum-hint break-keep">이 전시실에는 빈 받침대가 {hidden}개 더 있어요. 새 낱말을 기억할 때마다 하나씩 채워져요.</p>}
      {fadedHere > 0 && <p className="play-museum-hint play-museum-hint-dim break-keep">빛이 바랜 전시물 {fadedHere}개 — 오랜만이라 흐려졌을 뿐, 전시물은 그대로 내 것이에요. 눌러서 듣고 찾으면 오늘 다시 반짝여요.</p>}
      {picked && reviving === picked.id
        ? <ReviveDetail hall={current} word={picked.word} say={sayWord} recall={recall} onRevived={revive} onRecorded={recorded} onOpen={() => setReviving(null)} onClose={() => { setPick(null); setReviving(null) }} />
        : picked && <ExhibitDetail hall={current.id} word={picked.word} pool={pool} say={sayWord} canSpeak={canSpeak} onClose={() => setPick(null)} />}
      {touring
        ? <MuseumTour key={current.id} hall={current} questions={questions} say={say} onClose={() => setTour(null)} />
        : <CuratorDesk hall={current} counted={counted} claimed={currentClaimed} awaiting={currentAwaiting} canSpeak={canSpeak} tourReady={tourReady} onTour={() => { setTour(current.id); setPick(null) }} onAwait={ritualOn ? null : openRitual} />}
      {!current.complete && current.kind === 'wing' && <p className="play-museum-hint break-keep">{current.id === 'wing-misc'
        ? '다른 놀이에서 만난 낱말 중 표본실 분류에 없는 낱말을 기억하면 여기에 진열돼요. 그림이 없는 낱말은 낱말 카드나 색·수 견본으로 놓여요.'
        : `다른 놀이에서 만난 ${current.name.replace(/ 표본실$/, '')} 낱말을 기억하면 여기에 진열돼요. 이 표본실 받침대는 모두 ${current.slots.length}개예요.`}</p>}
      {museum.mode === 'words' && current.kind === 'theme' && !current.complete && <p className="play-museum-hint play-museum-legend break-keep"><b>불이 켜진 진열품</b>은 내가 기억한 낱말이에요. <b>그림자만 보이는 받침대</b>는 아직 못 만난 낱말 — 놀이에서 만나 기억하면 불이 켜져요.</p>}
      {museum.mode === 'count' && <p className="play-museum-hint break-keep">불이 켜진 받침대 수는 내가 기억한 낱말 수예요. 어떤 낱말인지 알려 주는 낱말 기록이 아직 없어서 진열품에 이름을 붙이지 않았어요.</p>}
      {(route.prev || route.next) && <nav className="play-museum-route" aria-label="전시실 이동">
        {route.prev && <button type="button" className="break-keep" data-dir="prev" onClick={() => go(route.prev!.id)}><ChevronLeft size={22} aria-hidden="true" /> {route.prev.name}</button>}
        {route.next && <button type="button" className="break-keep" data-dir="next" onClick={() => go(route.next!.id)}>{route.next.name} <ChevronRight size={22} aria-hidden="true" /></button>}
      </nav>}
    </div>
    {/* 가까운 목표는 맨 위(play-museum-goal) — 아래에는 다음에 열릴 전시실 문만(위 목표와 같으면 되풀이하지 않는다) */}
    {preview?.kind === 'locked' && goal?.kind !== 'locked' && <div className="play-museum-next" data-hall={preview.hall.id} data-kind={preview.kind}>
      <span className="play-museum-next-door" aria-hidden="true"><Lock size={22} /></span>
      <p className="break-keep"><strong>다음 전시실: {preview.hall.name}</strong> 아직 닫혀 있어요. 낱말을 {preview.need}개 더 기억하면 문이 열려요.</p>
    </div>}
  </section>
}
