// apps/web/src/components/kids/PetPlay.tsx
'use client'
// 동료와 직접 노는 짧은 놀이 — 장난감 놀이(끌어서 던지기·굴리기·물통에 넣기·별 긋기, 키보드 대안 포함)와 「영어 재주」 명령 카드(누르기 · 말해서 부르기),
// 「Remember ___?」 기억 회상(흐려진 낱말의 뜻 고르기 — 첫 답은 다시 만나기 기록으로 남기고, 동료가 그 낱말을 몸짓으로 흉내 낸다).
// 장난감 놀이는 차례마다 영어 지시 한 줄(「Throw it far!」 등)을 소리로 들려주고, 공·털실은 지시에 따라 목표 거리가 바뀐다.
// 한 판은 10초 안에 끝난다 — 키보드·스위치로 열었거나 보호자 접근성 설정(움직임 줄이기·편한 손)이 있으면 시간 제한 없이 「그만 놀기」로 끝낸다.
// 재주는 실제 말하기 누적 횟수로만 배운다. 놀이·회상은 성장·숙달·기분·금화에 산입하지 않는다. 움직임은 transform/opacity 만 쓰고, 동작 줄이기에서는 페이드만 남긴다.
// 아이 화면이라 보이는 글·화면 읽기 이름은 영어만 쓴다(R9 — 한국어 뜻·번역 없음). 기억 놀이는 영어 낱말(+소리)을 듣고 그림 셋 중 하나를 고른다.
// 규칙·좌표 계산: lib/play-content/pet-play.ts · 회상 문제: lib/play-content/companion-phrases.ts
import { BookmarkCheck, Check, Ear, Lock, Megaphone, Mic, MicOff, Sparkles, Volume2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  ACTION_MS, BALL_HOME, chaserX, clampPoint, commandsFor, DUCK_FLOAT, DUCK_HOME, FETCH_STEPS, freshTrick, heardCommand, inZone, isHeard, landingFor, LISTEN_MIN_TRICKS, listenTarget, matchesOrder, nextPower, nextStar,
  nextTrick, ORDER_PRAISE, PET_HOME, rolledOut, rollStep, rollTo, STAR_POINTS, starHit, THROW_POWERS, throwLanding, TOY_GAMES, TOY_GOODBYE_MS, TOY_SESSION_MS, toyOrder, toySessionMs, tricksFor, TUB, wordAct, yarnGoal, YARN_START, yarnSpin,
  type PetAction, type PetCommand, type PetTrick, type Point, type ThrowPower, type ToyId, type WordAct,
} from '@/lib/play-content/pet-play'
import type { CompanionId } from '@/lib/play-content/companions'
import { isRecalled, recallLine, type Phrase, type RecallQuiz } from '@/lib/play-content/companion-phrases'
import type { PlayGrowth } from '@/lib/play-content/growth'
import { PLAY_WORDS } from '@/lib/play-content/words'
import { finish as finishCelebration, useCelebrationTurn } from '@/lib/play-content/celebrate-queue'
import { sfx } from '@/lib/play-content/sfx'
import { PlayAmbience } from './PlayAmbience'
import { speakEnglish } from '@/lib/play-content/speak'
import { createRecognizer, type Recognizer } from '@/lib/workspace/speech-recognition'
import { PLAY_VOICE_COMMAND_KEY, VOICE_COMMAND_LANG, voiceCommandsEnabled, voiceCommandsOnDevice } from '@/lib/play-device/voice-commands'
import { readMotionPreference } from '@/components/layout/DevicePreferences'
import { PLAY_HAND_KEY } from './PlayAccessibility'
import { KidsFigure } from './KidsFigure'
import { usePlayRecall } from './PlayRecall'
import './play-pet-play.css'

/**
 * 보호자 접근성 설정을 읽기만 한다(PlayAccessibilitySettings 가 저장한 값) — 「움직임 더 줄이기」를 켰거나 편한 손을 정해 둔 기기.
 * 저장소를 못 읽으면 설정 없음으로 본다.
 */
function readToyPaceSettings(): { motionReduced: boolean; handSet: boolean } {
  let handSet = false
  try { handSet = localStorage.getItem(PLAY_HAND_KEY) !== null } catch { /* 저장소 없음 */ }
  let motionReduced = false
  try { motionReduced = readMotionPreference() === 'on' } catch { /* 저장소 없음 */ }
  return { motionReduced, handSet }
}

/** 마당 안 비율 좌표에 놓기 — 마당 전체 크기의 층을 옮겨 transform 만으로 자리를 바꾼다 */
function At({ at, className, children }: { at: Point; className?: string; children: ReactNode }) {
  return <span className={`play-toy-at${className ? ` ${className}` : ''}`} style={{ '--tx': `${at.x * 100}%` } as React.CSSProperties}>
    <span className="play-toy-at-y" style={{ '--ty': `${at.y * 100}%` } as React.CSSProperties}>{children}</span>
  </span>
}

function ToyArt({ id }: { id: ToyId }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="play-toy-art" src={`/kids/care-${id}.webp`} alt="" aria-hidden="true" draggable={false} />
}

/** 포인터 위치 → 마당 안 비율 좌표 */
function localPoint(field: HTMLElement | null, event: { clientX: number; clientY: number }): { point: Point; aspect: number } | null {
  if (!field) return null
  const rect = field.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  return { point: { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }, aspect: rect.width / rect.height }
}

/** 장난감 놀이 영어 안내(아이 화면) — 규칙 자료(TOY_GAMES)의 한국어 안내 대신 보인다 */
export const TOY_TEXT: Record<ToyId, { title: string; how: string; keys: string }> = {
  ball: { title: 'Fetch', how: 'Drag the ball forward and let go.', keys: 'Arrows pick how far. Enter throws.' },
  yarn: { title: 'Yarn roll', how: 'Roll the yarn to the line.', keys: 'The right arrow rolls it.' },
  duck: { title: 'Duck bath', how: 'Put the duck in the tub, then tap it.', keys: 'Enter puts it in. Enter again: quack!' },
  wand: { title: 'Star magic', how: 'Touch all five stars with the wand.', keys: 'Tab to a star. Enter lights it.' },
}
/** 던질 거리 단추(영어) */
export const POWER_TEXT: Record<ThrowPower, string> = { near: 'Near', mid: 'Middle', far: 'Far' }

const GOT_IT: Phrase = { en: 'Got it!', ko: '잡았다!' }
const SPLASH: Phrase = { en: 'Splash!', ko: '첨벙!' }
const BYE: Phrase = { en: 'That was fun!', ko: '정말 재밌었어!' }

type Phase = 'ready' | 'drag' | 'fly' | 'chase' | 'back' | 'cheer'

/**
 * 장난감 놀이 한 판(10초 이내). 끝나면 onClose — 기록·금화·성장은 건드리지 않는다.
 * keyboard: 키보드·스위치로 열었는가. 그렇거나 보호자 접근성 설정이 있거나 놀이 중 키보드를 쓰면 시간 제한 없이 논다.
 */
export function PetToyPlay({ toy, petArt, petName, color, onClose, keyboard = false }: { toy: ToyId; petArt: string; petName: string; color: string; onClose: () => void; keyboard?: boolean }) {
  const game = TOY_GAMES[toy]
  // 놀이는 사용자가 연 뒤에만 그려지므로(서버 그리기 없음) 처음 값에서 기기 설정을 읽는다
  const [relaxed, setRelaxed] = useState(() => toySessionMs({ keyboard, ...readToyPaceSettings() }) === null)
  const field = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const [phase, setPhase] = useState<Phase>('ready')
  const [done, setDone] = useState(0)
  const [ended, setEnded] = useState(false)
  const [say, setSay] = useState<{ phrase: Phrase; n: number } | null>(null)
  const [pet, setPet] = useState<Point>(PET_HOME)
  const [hop, setHop] = useState(0)
  const [item, setItem] = useState<Point>(toy === 'duck' ? DUCK_HOME : toy === 'yarn' ? { x: YARN_START, y: BALL_HOME.y } : toy === 'wand' ? { x: 0.5, y: 0.5 } : BALL_HOME)
  const [power, setPower] = useState<ThrowPower>('mid')
  const [floating, setFloating] = useState(false)
  const [lit, setLit] = useState<boolean[]>(() => STAR_POINTS.map(() => false))
  const drag = useRef<{ from: Point; moved: boolean } | null>(null)
  const swallowClick = useRef(false)

  const talk = (phrase: Phrase) => { setSay(prev => ({ phrase, n: (prev?.n ?? 0) + 1 })); speakEnglish(phrase.en) }
  const score = () => { setHop(count => count + 1); setDone(count => count + 1) }
  const [held, setHeld] = useState(false)
  // 이번 차례의 영어 지시 — 차례 번호(오리는 물에 떴는지)로만 정한다
  const order = toyOrder(toy, done, floating)
  const goal = yarnGoal(order.target)
  const thrown = useRef<ThrowPower>('mid')
  const spokeRound = useRef(-1)
  // 차례가 시작될 때(준비 자세) 지시를 한 번 소리로 들려준다 — 끝난 뒤에는 말하지 않는다
  useEffect(() => {
    if (ended || phase !== 'ready' || done >= game.rounds || spokeRound.current === done) return
    spokeRound.current = done
    speakEnglish(order.en)
  }, [done, phase, ended]) // eslint-disable-line react-hooks/exhaustive-deps

  // 정한 횟수를 다 하면 축하를 잠깐 보여 주고 끝낸다
  useEffect(() => {
    if (done < game.rounds) return
    const timer = setTimeout(() => setEnded(true), 900)
    return () => clearTimeout(timer)
  }, [done, game.rounds])

  // 열리면 바로 놀 수 있게 첫 장난감(별 놀이는 첫 별)에 초점을 둔다 — 화면도 그 자리로 온다
  useEffect(() => { field.current?.querySelector<HTMLButtonElement>('button')?.focus() }, [])
  // 한 판 길이 제한 — 끝 인사까지 10초 안. 느린 입력(키보드·스위치)·접근성 설정이면 제한 없이 「그만 놀기」로 끝낸다
  useEffect(() => {
    if (relaxed) return
    const timer = setTimeout(() => setEnded(true), TOY_SESSION_MS)
    return () => clearTimeout(timer)
  }, [relaxed])
  // 놀이 중에 키보드·스위치(Enter·Space·화살표·Tab)를 쓰면 그때부터 시간 제한을 푼다
  const onPlayKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!relaxed && !ended && /^(Enter| |Spacebar|Tab|Arrow(Left|Right|Up|Down))$/.test(event.key)) setRelaxed(true)
  }
  useEffect(() => {
    if (!ended) return
    talk(BYE)
    const timer = setTimeout(() => close.current(), TOY_GOODBYE_MS)
    return () => clearTimeout(timer)
  }, [ended]) // eslint-disable-line react-hooks/exhaustive-deps

  // 공 물어 오기: 날아감 → 쫓아감 → 물고 돌아옴
  useEffect(() => {
    if (toy !== 'ball' || ended) return
    let timer: ReturnType<typeof setTimeout> | undefined
    if (phase === 'fly') timer = setTimeout(() => { setPhase('chase'); setPet({ x: item.x - 0.07, y: PET_HOME.y }); sfx('swish') }, FETCH_STEPS.fly)
    else if (phase === 'chase') timer = setTimeout(() => { setPhase('back'); setPet(PET_HOME); setItem({ x: PET_HOME.x + 0.09, y: PET_HOME.y + 0.04 }) }, FETCH_STEPS.chase)
    // 지시한 거리에 던졌으면 그 거리를 영어로 한 번 더 칭찬한다(아니어도 잡아 오고 한 번으로 센다 — 잃는 것 없음)
    else if (phase === 'back') timer = setTimeout(() => { setPhase('cheer'); talk(matchesOrder(order, thrown.current) ? ORDER_PRAISE[thrown.current] : GOT_IT); sfx('correct'); score() }, FETCH_STEPS.back)
    else if (phase === 'cheer') timer = setTimeout(() => { setPhase('ready'); setItem(BALL_HOME) }, 700)
    return () => clearTimeout(timer)
  }, [phase, toy, ended]) // eslint-disable-line react-hooks/exhaustive-deps

  const throwBall = (landing: Point, thrownPower: ThrowPower) => {
    if (phase !== 'ready' && phase !== 'drag') return
    thrown.current = thrownPower
    setItem(landing); setPhase('fly'); talk(game.cheer); sfx('tap')
  }

  // 털실·오리·별: 한 번 성공하면 잠깐 축하 뒤 다시 처음 자리
  useEffect(() => {
    if (phase !== 'cheer' || toy === 'ball') return
    const timer = setTimeout(() => {
      setPhase('ready')
      if (toy === 'yarn') { setItem({ x: YARN_START, y: BALL_HOME.y }); setPet(PET_HOME) }
      if (toy === 'wand') setLit(STAR_POINTS.map(() => false))
    }, 1_000)
    return () => clearTimeout(timer)
  }, [phase, toy])

  const rollYarn = (x: number) => {
    if (phase === 'cheer' || ended) return
    const next = rollTo(x)
    setItem({ x: next, y: BALL_HOME.y })
    setPet({ x: chaserX(next), y: PET_HOME.y })
    if (rolledOut(next, goal)) { setPhase('cheer'); setPet({ x: Math.min(0.8, next - 0.08), y: PET_HOME.y }); talk(game.cheer); sfx('correct'); score() }
  }

  const duckIntoTub = () => { setFloating(true); setItem(DUCK_FLOAT); setPet({ x: 0.5, y: PET_HOME.y }); talk(SPLASH); sfx('water') }
  const quack = () => { if (phase === 'cheer' || ended) return; setPhase('cheer'); talk(game.cheer); sfx('chirp'); score() }

  const lightStar = (index: number) => {
    if (phase === 'cheer' || ended || lit[index]) return
    const next = lit.map((on, i) => on || i === index)
    setLit(next); sfx('star')
    if (next.every(Boolean)) { setPhase('cheer'); talk(game.cheer); sfx('correct'); score() }
  }

  // 포인터: 장난감을 끌기(공·털실·오리) — 손가락을 떼면 놓는다
  const onItemDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (ended || toy === 'wand') return
    if (toy === 'ball' && phase !== 'ready') return
    if (toy === 'duck' && floating) return
    const at = localPoint(field.current, event)
    if (!at) return
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 포인터 잡기 실패는 무시 */ }
    drag.current = { from: at.point, moved: false }
    setHeld(true)
    if (toy === 'ball') setPhase('drag')
  }
  const onItemMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const current = drag.current
    if (!current) return
    const at = localPoint(field.current, event)
    if (!at) return
    if (!current.moved && Math.hypot(at.point.x - current.from.x, at.point.y - current.from.y) > 0.03) { current.moved = true; sfx('lift') }
    if (!current.moved) return
    if (toy === 'yarn') rollYarn(at.point.x)
    else setItem(clampPoint(at.point))
  }
  const onItemUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const current = drag.current
    drag.current = null
    setHeld(false)
    if (!current) return
    const at = localPoint(field.current, event)
    if (!current.moved || !at) { if (toy === 'ball') setPhase('ready'); return }
    swallowClick.current = true
    if (toy === 'ball') { const thrownBall = throwLanding(current.from, at.point); throwBall(thrownBall.landing, thrownBall.power) }
    else if (toy === 'duck') { if (inZone(at.point, TUB)) duckIntoTub(); else { setItem(DUCK_HOME); sfx('back') } }
  }
  const onItemCancel = () => { drag.current = null; setHeld(false); if (toy === 'ball' && phase === 'drag') { setPhase('ready'); setItem(BALL_HOME) } }

  // 탭·Enter·Space — 끌지 않고 누른 경우
  const onItemClick = () => {
    if (swallowClick.current) { swallowClick.current = false; return }
    if (ended) return
    if (toy === 'ball') throwBall(landingFor(power), power)
    else if (toy === 'yarn') rollYarn(rollStep(item.x, 1))
    else if (toy === 'duck') { if (floating) quack(); else duckIntoTub() }
  }
  const onItemKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0
    if (!step) return
    event.preventDefault()
    if (toy === 'ball' && phase === 'ready') setPower(prev => nextPower(prev, step))
    if (toy === 'yarn') rollYarn(rollStep(item.x, step))
  }

  // 별 긋기: 마당 위를 누른 채 지나가면 가까운 별이 켜진다
  const drawing = useRef(false)
  const onFieldDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (toy !== 'wand' || ended) return
    drawing.current = true
    setHeld(true)
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* 무시 */ }
    traceAt(event)
  }
  const traceAt = (event: ReactPointerEvent<HTMLDivElement>) => {
    const at = localPoint(field.current, event)
    if (!at) return
    setItem(clampPoint(at.point, 0.02))
    const hit = starHit(at.point, lit, at.aspect)
    if (hit !== null) lightStar(hit)
  }
  const onFieldMove = (event: ReactPointerEvent<HTMLDivElement>) => { if (toy === 'wand' && drawing.current) traceAt(event) }
  const onFieldUp = () => { drawing.current = false; setHeld(false) }

  const litCount = lit.filter(Boolean).length
  const following = toy === 'wand' ? nextStar(lit) : null
  const itemLabel = toy === 'ball'
    ? `Throw the ball — ${order.target ? `goal ${POWER_TEXT[order.target]}, ` : ''}now ${POWER_TEXT[power]}. Drag and let go, or press Enter`
    : toy === 'yarn' ? `Roll the yarn — ${order.target === 'near' ? 'to the middle line' : 'to the end line'}. Drag, or press the right arrow`
      : floating ? 'Tap the duck — quack!' : 'Put the duck in the tub'

  // 바깥 onKeyDown 은 키보드 사용을 알아채기만 한다(동작은 안쪽 단추가 한다)
  return <div className="play-toy" role="group" aria-labelledby={`play-toy-title-${toy}`} data-ended={ended || undefined} data-relaxed={relaxed || undefined} onKeyDown={onPlayKey} style={{ '--cp-color': color } as React.CSSProperties}>
    <PlayAmbience kind="meadow" />
    <div className="play-toy-head">
      <p id={`play-toy-title-${toy}`} className="break-keep" lang="en"><b>{TOY_TEXT[toy].title} with {petName}</b><small>{TOY_TEXT[toy].how}</small></p>
      <button type="button" className="play-toy-close break-keep" lang="en" onClick={() => close.current()}><X size={18} aria-hidden="true" />Stop</button>
    </div>
    <p className="play-toy-order" aria-live="polite" data-ended={ended || undefined}>
      <button type="button" className="play-toy-order-say" onClick={() => speakEnglish(order.en)} aria-label={`Hear it again — ${order.en}`}><Volume2 size={20} aria-hidden="true" /></button>
      <b lang="en">{order.en}</b>
    </p>
    <div
      ref={field}
      className="play-toy-field"
      data-toy={toy}
      data-phase={phase}
      data-held={held || undefined}
      style={{ '--toy-session': `${TOY_SESSION_MS}ms` } as React.CSSProperties}
      onPointerDown={onFieldDown}
      onPointerMove={onFieldMove}
      onPointerUp={onFieldUp}
      onPointerCancel={onFieldUp}
    >
      {!relaxed && <span className="play-toy-clock" aria-hidden="true"><i /></span>}
      {toy === 'ball' && phase === 'ready' && <span className="play-toy-marks" aria-hidden="true">{THROW_POWERS.map(entry => <i key={entry} data-on={entry === power || undefined} data-target={entry === order.target || undefined} style={{ '--mx': `${landingFor(entry).x * 100}%` } as React.CSSProperties} />)}</span>}
      {toy === 'yarn' && <span className="play-toy-goal" data-near={order.target === 'near' || undefined} style={{ '--goal': `${goal * 100}%` } as React.CSSProperties} aria-hidden="true" />}
      {toy === 'duck' && <span className="play-toy-tub" data-full={floating || undefined} aria-hidden="true"><i /></span>}
      {toy === 'wand' && <svg className="play-toy-star-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <polygon points={STAR_POINTS.map(point => `${point.x * 100},${point.y * 100}`).join(' ')} />
      </svg>}
      {toy === 'wand' && STAR_POINTS.map((point, index) => <At key={index} at={point}>
        <button type="button" className="play-toy-star" data-lit={lit[index] || undefined} data-next={following === index || undefined} onClick={() => lightStar(index)} aria-pressed={lit[index]} aria-label={`Star ${index + 1}${lit[index] ? ' — lit' : ''}`}>
          <i aria-hidden="true" />
        </button>
      </At>)}
      <At at={pet} className="play-toy-pet-at">
        <span className="play-toy-pet" data-hop={hop % 2 ? 'a' : hop ? 'b' : undefined} data-cheer={phase === 'cheer' || ended || undefined}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={petArt} alt="" aria-hidden="true" draggable={false} />
        </span>
      </At>
      {toy === 'wand'
        ? <At at={item} className="play-toy-wand-at"><span className="play-toy-wand" aria-hidden="true"><ToyArt id="wand" /></span></At>
        : <At at={item} className="play-toy-item-at">
            <button
              type="button"
              className="play-toy-item"
              data-spin={toy === 'yarn' || undefined}
              style={toy === 'yarn' ? { '--spin': `${yarnSpin(item.x)}deg` } as React.CSSProperties : undefined}
              aria-label={itemLabel}
              onPointerDown={onItemDown}
              onPointerMove={onItemMove}
              onPointerUp={onItemUp}
              onPointerCancel={onItemCancel}
              onClick={onItemClick}
              onKeyDown={onItemKey}
            ><ToyArt id={toy} /></button>
          </At>}
      <p className="play-toy-say" role="status" aria-live="polite">
        {say && <span key={say.n} className="play-toy-bubble break-keep" lang="en"><b>{say.phrase.en}</b></span>}
      </p>
    </div>
    <div className="play-toy-foot">
      {toy === 'ball' && <div className="play-toy-power" role="group" aria-label="How far" lang="en">
        {THROW_POWERS.map(entry => <button key={entry} type="button" aria-pressed={entry === power} data-target={entry === order.target || undefined} disabled={phase !== 'ready'} onClick={() => { setPower(entry); throwBall(landingFor(entry), entry) }} className="break-keep">{POWER_TEXT[entry]}</button>)}
      </div>}
      {toy === 'wand' && <span className="play-toy-count break-keep" lang="en">Stars {litCount}/{STAR_POINTS.length}</span>}
      <span className="play-toy-rounds" aria-label={`${done} of ${game.rounds} done`}>{Array.from({ length: game.rounds }, (_, index) => <i key={index} data-on={index < done || undefined} aria-hidden="true">{index < done && <Check size={14} />}</i>)}</span>
      <small className="play-toy-keys break-keep" lang="en">{TOY_TEXT[toy].keys}{relaxed && <> · No timer. Press Stop when you are done.</>}</small>
    </div>
  </div>
}

/** 음성 인식을 이 기기에서 쓸 수 없게 된 오류(권한 거부·마이크 없음 등) — 이후로는 카드로만 부른다 */
const VOICE_BLOCKED = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'])
/** 한 번 듣는 최대 길이 — 넘으면 조용히 멈춘다 */
export const VOICE_LISTEN_MS = 7_000

type VoiceState = { state: 'listening' | 'heard' | 'again' | 'cards'; said: string; n: number; action?: PetAction }

/** 이 기기에서 본 재주 수(아이·동료별) — 없으면 null */
const trickKey = (childId: string, companionId: CompanionId) => `everyen-play-tricks:${childId}:${companionId}`
function readSeenTricks(childId: string, companionId: CompanionId): number | null {
  try {
    const raw = localStorage.getItem(trickKey(childId, companionId))
    const value = raw === null ? NaN : Number(raw)
    return Number.isFinite(value) ? value : null
  } catch { return null }
}

/** 새 재주 축하가 차례를 쥐는 시간 — 영어 한 마디와 동작 한 번 */
const TRICK_CHEER_MS = 2_600

/**
 * 같은 탭에서 보호자 「말해서 부르기」 설정이 바뀌었음을 알리는 창 이벤트 이름.
 * 설정 저장(setVoiceCommandsEnabled)이 이 이벤트를 보내면 열려 있는 재주 카드가 바로 따른다.
 */
export const VOICE_COMMANDS_CHANGE_EVENT = 'everyen-play-voice-commands-change'

/**
 * 보호자 「말해서 부르기」 설정(기기 저장값)을 읽고, 바뀌면 바로 따른다 — 다른 탭(storage 이벤트)·같은 탭(설정 변경 이벤트)·
 * 화면으로 돌아올 때(focus·visibilitychange). 서버 그리기와 어긋나지 않게 처음 값은 끔이고 화면이 뜬 뒤에 읽는다.
 */
function useVoiceCommandsOn(): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const sync = () => setOn(voiceCommandsEnabled())
    const storage = (event: StorageEvent) => { if (event.key === PLAY_VOICE_COMMAND_KEY || event.key === null) sync() }
    const visible = () => { if (document.visibilityState !== 'hidden') sync() }
    sync()
    window.addEventListener(VOICE_COMMANDS_CHANGE_EVENT, sync)
    window.addEventListener('storage', storage)
    window.addEventListener('focus', sync)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.removeEventListener(VOICE_COMMANDS_CHANGE_EVENT, sync)
      window.removeEventListener('storage', storage)
      window.removeEventListener('focus', sync)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])
  return on
}

/**
 * 「영어 재주」: 말하기 누적 횟수로 배운 재주만 카드로 보이고, 카드를 고르면 영어로 들려주고 동료가 그 동작을 한다.
 * 다음 재주 이름만 보이고(남은 말하기 수는 보이지 않는다), 새 재주를 배우면 이 기기에서 한 번 축하한다(영어 음성 + 동작).
 * 영어(en-US)를 기기 안에서 인식할 수 있다고 브라우저가 확인해 주고 보호자가 켠 기기에서는 「말해서 부르기」로 아이가 직접 말하면,
 * 인식된 글에 명령의 핵심 낱말이 있을 때
 * 동료가 움직인다(채점·저장·성장 산입 없음, 녹음 파일을 만들지 않는다). 마이크 권한은 그 버튼을 누를 때만 묻는다.
 * 「듣고 맞히기」는 재주가 셋 이상일 때 소리만 듣고 카드를 고른다.
 * speakTotal 을 넘기지 않으면 재주 표 전체를 카드로 보인다(성장 기록이 없는 화면).
 * onCheer 는 새 재주 축하가 시작되는 순간 한 번 — 이 카드를 감싼 칸이 닫혀 있으면 열어 축하가 보이게 한다(돌봄 독).
 */
export function PetCommandPlay({ companionId, petName, onAct, speakTotal, childId, onCheer }: { companionId: CompanionId; petName: string; onAct: (action: PetAction) => void; speakTotal?: number; childId?: string; onCheer?: () => void }) {
  const commands = commandsFor(companionId, speakTotal)
  const upcoming = speakTotal === undefined ? null : nextTrick(companionId, speakTotal)
  const canListen = commands.length >= LISTEN_MIN_TRICKS
  // 새 재주 축하 — 이 기기에서 본 재주 수보다 많이 배웠으면 가장 최근 재주를 한 번
  const [fresh, setFresh] = useState<PetTrick | null>(null)
  useEffect(() => {
    if (!childId || speakTotal === undefined) return
    const { trick, next } = freshTrick(companionId, speakTotal, readSeenTricks(childId, companionId))
    try { localStorage.setItem(trickKey(childId, companionId), String(next)) } catch { /* 저장소 없음 */ }
    if (trick) setFresh(trick)
  }, [childId, companionId, speakTotal])
  const cheerKey = `trick-${companionId}`
  const cheerTurn = useCelebrationTurn(cheerKey, fresh !== null, 4)
  useEffect(() => {
    if (!cheerTurn || !fresh) return
    onCheer?.()
    speakEnglish(`New trick! ${fresh.en}`)
    perform.current(fresh.action); sfx('evolve')
    const timer = setTimeout(() => finishCelebration(cheerKey), TRICK_CHEER_MS)
    return () => clearTimeout(timer)
  }, [cheerTurn]) // eslint-disable-line react-hooks/exhaustive-deps
  const [mode, setMode] = useState<'call' | 'listen'>('call')
  const [turn, setTurn] = useState(0)
  const [result, setResult] = useState<{ kind: 'yes' | 'again'; picked: PetAction; n: number } | null>(null)
  const [missed, setMissed] = useState<PetAction[]>([])
  const target = listenTarget(turn, commands)
  const [busy, setBusy] = useState(false)
  // 카드 위 재주 모션 — 부른 카드의 영어 글자가 그 재주 동작을 한 번 한다(큰 무대가 없어도 보인다)
  const [moving, setMoving] = useState<{ action: PetAction; n: number } | null>(null)
  useEffect(() => {
    if (!moving) return
    const timer = setTimeout(() => setMoving(null), ACTION_MS)
    return () => clearTimeout(timer)
  }, [moving])
  /** 동료(큰 무대)와 카드가 함께 재주를 한다 */
  const perform = useRef((action: PetAction) => { onAct(action); setMoving(prev => ({ action, n: (prev?.n ?? 0) + 1 })) })
  perform.current = (action: PetAction) => { onAct(action); setMoving(prev => ({ action, n: (prev?.n ?? 0) + 1 })) }
  useEffect(() => {
    if (!busy) return
    const timer = setTimeout(() => setBusy(false), ACTION_MS)
    return () => clearTimeout(timer)
  }, [busy])

  // 말해서 부르기 — 아이 목소리는 기기 안에서만 글자로 바꾼다. 보호자가 켰고(기본 끔) 브라우저가 기기 안 인식(processLocally)을
  // 지금 쓸 수 있다고 확인해 줄 때만 단추를 보인다. 판정 불가·미지원·언어 팩 없음은 숨긴다(서버 인식으로 새지 않게).
  // 확인은 화면이 뜬 뒤·보호자가 켤 때 한다(서버 그리기와 어긋나지 않게). 여기서는 권한을 묻지 않는다.
  // 보호자 설정은 바뀌는 즉시 따른다(useVoiceCommandsOn) — 끄면 듣던 것도 멈춘다
  const voiceOn = useVoiceCommandsOn()
  const [onDevice, setOnDevice] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const canTalk = voiceOn && onDevice && !blocked
  const [voice, setVoice] = useState<VoiceState | null>(null)
  const recognizer = useRef<Recognizer | null>(null)
  useEffect(() => () => { recognizer.current?.abort(); recognizer.current = null }, [])
  useEffect(() => {
    if (!voiceOn) { setOnDevice(false); return }
    let live = true
    voiceCommandsOnDevice().then(ok => { if (live) setOnDevice(ok) }, () => { if (live) setOnDevice(false) })
    return () => { live = false }
  }, [voiceOn])
  useEffect(() => {
    if (voiceOn) return
    recognizer.current?.abort()
    setVoice(prev => (prev && prev.state !== 'cards' ? null : prev))
  }, [voiceOn])
  useEffect(() => {
    if (voice?.state !== 'listening') return
    const timer = setTimeout(() => recognizer.current?.stop(), VOICE_LISTEN_MS)
    return () => clearTimeout(timer)
  }, [voice?.state, voice?.n])
  const stopTalking = () => { recognizer.current?.abort(); setVoice(null) }
  const talk = () => {
    if (voice?.state === 'listening') { recognizer.current?.stop(); return }
    try { window.speechSynthesis?.cancel() } catch { /* 음성 출력 없음 */ }
    const rec = recognizer.current ?? (recognizer.current = createRecognizer(VOICE_COMMAND_LANG, { processLocally: true }))
    const n = (voice?.n ?? 0) + 1
    let handled = false
    const hear = (text: string): boolean => {
      if (handled) return true
      const hit = heardCommand(text, commands)
      if (!hit) return false
      handled = true
      setVoice({ state: 'heard', said: text, n, action: hit.action })
      perform.current(hit.action); sfx('correct')
      rec.stop()
      return true
    }
    setVoice({ state: 'listening', said: '', n })
    const started = rec.start({
      onInterim: text => { if (!hear(text)) setVoice(prev => prev && prev.n === n && prev.state === 'listening' ? { ...prev, said: text } : prev) },
      onFinal: text => { hear(text) },
      onError: error => { if (VOICE_BLOCKED.has(error)) { handled = true; setBlocked(true); setVoice({ state: 'cards', said: '', n }) } },
      onEnd: () => { setVoice(prev => prev && prev.n === n && prev.state === 'listening' ? { ...prev, state: 'again' } : prev) },
    })
    if (!started) { setBlocked(true); setVoice({ state: 'cards', said: '', n }) }
  }

  const call = (command: PetCommand) => { speakEnglish(command.en); perform.current(command.action); sfx('tap') }
  const listen = () => { speakEnglish(target.en) }
  const pick = (command: PetCommand) => {
    if (busy) return
    if (isHeard(target, command)) {
      setResult(prev => ({ kind: 'yes', picked: command.action, n: (prev?.n ?? 0) + 1 }))
      perform.current(command.action); sfx('correct'); setBusy(true)
      setMissed([]); setTurn(count => count + 1)
    } else {
      setResult(prev => ({ kind: 'again', picked: command.action, n: (prev?.n ?? 0) + 1 }))
      setMissed(prev => prev.includes(command.action) ? prev : [...prev, command.action]); sfx('retry')
      speakEnglish(target.en, 0.7)
    }
  }
  const switchMode = (next: 'call' | 'listen') => {
    stopTalking()
    setMode(next); setResult(null); setMissed([])
    if (next === 'listen') speakEnglish(listenTarget(turn, commands).en)
  }
  const listening = voice?.state === 'listening'
  const heardAction = voice?.state === 'heard' ? voice.action : undefined
  return <section className="play-command" aria-labelledby="play-command-title" lang="en">
    <h4 id="play-command-title" className="break-keep"><Megaphone size={20} aria-hidden="true" /> English tricks{speakTotal !== undefined && <em className="play-command-count">{commands.length}/{tricksFor(companionId).length}</em>}</h4>
    {fresh && <p className="play-trick-new break-keep" role="status" data-cheer={cheerTurn || undefined}>
      <Sparkles size={22} aria-hidden="true" />
      <span><b>{petName} learned a new trick!</b> <q lang="en">{fresh.en}</q> <small>You talked in English and {petName} learned it.</small></span>
      <button type="button" className="break-keep" onClick={() => call(fresh)}>Show me</button>
    </p>}
    <div className="play-command-modes" role="group" aria-label="How to play">
      <button type="button" aria-pressed={mode === 'call'} onClick={() => switchMode('call')} className="break-keep"><Megaphone size={18} aria-hidden="true" />I call</button>
      <button type="button" aria-pressed={mode === 'listen'} disabled={!canListen} onClick={() => switchMode('listen')} className="break-keep"><Ear size={18} aria-hidden="true" />Listen and pick{!canListen && <Lock size={16} aria-label={`Opens with ${LISTEN_MIN_TRICKS} tricks`} />}</button>
    </div>
    {mode === 'listen'
      ? <div className="play-command-listen">
          <button type="button" className="play-command-replay break-keep" onClick={listen}><Volume2 size={20} aria-hidden="true" />Hear again</button>
          <p className="break-keep" role="status">{result?.kind === 'yes'
            ? <><Check size={16} aria-hidden="true" /> Yes! Watch {petName}. Listen for the next one.</>
            : result?.kind === 'again' ? 'Listen again. I will say it slowly.' : 'Listen, then pick the card.'}</p>
        </div>
      : <>
          <p className="play-command-how break-keep">{canTalk
            ? <>Tap a card to hear it. Or tap Say it and say the card. {petName} will move!</>
            : <>Tap a card to call it. {petName} will move!</>}</p>
          {canTalk && <div className="play-command-talk" data-listening={listening || undefined}>
            <button type="button" className="play-command-mic break-keep" aria-pressed={listening} onClick={talk}>
              {listening ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}{listening ? 'Stop' : 'Say it'}
            </button>
            {listening && <span className="play-command-ear" aria-hidden="true"><i /><i /><i /></span>}
          </div>}
          {voice && <p className="play-command-voice break-keep" role="status" data-state={voice.state}>
            {voice.state === 'listening'
              ? voice.said ? <>I hear <q lang="en">{voice.said}</q></> : <>Listening. Say the card out loud!</>
              : voice.state === 'heard'
                ? <><Check size={16} aria-hidden="true" /> <q lang="en">{voice.said}</q> — {petName} got it!</>
                : voice.state === 'again'
                  ? <>{petName} is listening. Say it again, or tap the card.</>
                  : <>Tap a card to call it.</>}
          </p>}
        </>}
    <ul className="play-command-cards">
      {commands.map(command => <li key={command.action}>
        <button
          type="button"
          data-action={command.action}
          data-move={moving?.action === command.action || undefined}
          data-missed={(mode === 'listen' && missed.includes(command.action)) || undefined}
          data-yes={(mode === 'listen' && result?.kind === 'yes' && result.picked === command.action) || (mode === 'call' && heardAction === command.action) || undefined}
          onClick={() => mode === 'call' ? call(command) : pick(command)}
          aria-label={mode === 'call' ? `Call ${command.en}` : `Pick ${command.en}`}
        >
          <b lang="en" key={moving?.action === command.action ? moving.n : 0}>{command.en}</b>
          {mode === 'listen' && missed.includes(command.action) && <small className="break-keep">Not this one</small>}
        </button>
      </li>)}
      {upcoming && mode === 'call' && <li>
        <p className="play-command-next" aria-label={`Next trick: ${upcoming.trick.en}. Talk in English to learn it`}>
          <Lock size={18} aria-hidden="true" />
          <b lang="en">{upcoming.trick.en}</b>
        </p>
      </li>}
    </ul>
    <p className="play-command-note break-keep">{upcoming
      ? <>Talk in English and {petName} learns new tricks. Next: <q lang="en">{upcoming.trick.en}</q>. </>
      : speakTotal !== undefined ? <>{petName} knows every trick! </> : null}Your voice is not saved.</p>
  </section>
}

/** 낱말 소리 한 번 — 검토된 낱말 녹음(KidsWord.audio)이 있으면 그것을, 없거나 못 틀면 기기 영어 음성으로 */
function playWordClip(src: string | undefined, fallback: string) {
  if (!src || typeof Audio === 'undefined') { speakEnglish(fallback); return }
  try {
    const clip = new Audio(src)
    const started = clip.play()
    if (started && typeof started.catch === 'function') started.catch(() => speakEnglish(fallback))
  } catch { speakEnglish(fallback) }
}

/** 낱말 몸짓 반응 — 맞히면 기뻐하며 그 낱말을 흉내, 처음 틀리면 정답 낱말을 몸짓 힌트로 */
type Charade = { act: WordAct; kind: 'joy' | 'hint'; n: number }

/**
 * 「Remember ___?」 기억 회상: 한 번 기억했지만 지금은 흐려진 낱말(growth.learnedWords 중 knownWords 에 없는 것)을 동료가 영어로 묻고(낱말 소리가 있으면 그 소리),
 * 아이가 그림 셋 중 하나를 고른다. 보기는 아이가 기억했던 낱말 중 그림이 있는 것에서만, 정답 근거는 검토된 낱말 사전(뜻·그림)에만 둔다.
 * 한국어 뜻은 화면에도 화면 읽기 이름에도 내지 않는다(R9). 그림 보기를 셋 만들 수 없으면 보이지 않는다.
 * 아이가 처음 고른 답 하나만 「다시 떠올리기」 입구(usePlayRecall)로 보내 다시 만나기와 같은 기억 기록으로 남긴다(다시 고른 답은 보내지 않는다).
 * 서버가 기록했다고 답할 때만(true/false) 「기억 기록」 표시를 보인다. 입구가 없거나 기록되지 않으면 표시 없이 그대로 논다.
 * 맞히면 동료가 그 낱말을 재주 동작으로 흉내 내고(onAct 가 있으면 큰 무대의 동료도), 틀리면 잃는 것 없이 몸짓 힌트를 보고 다시 고른다.
 * 금화는 더하지 않는다. 낱말 기록이 없으면 보이지 않는다.
 */
export function PetRecallPlay({ growth, petName, petArt, color, companionId, onAct }: { growth: Pick<PlayGrowth, 'learnedWords' | 'knownWords'>; petName: string; petArt?: string; color?: string; companionId?: CompanionId; onAct?: (action: PetAction) => void }) {
  const recall = usePlayRecall()
  const [turn, setTurn] = useState(0)
  const [missed, setMissed] = useState<string[]>([])
  const [solved, setSolved] = useState(0)
  const live = useMemo(() => recallLine({ learnedWords: growth.learnedWords, knownWords: growth.knownWords }, turn, PLAY_WORDS), [growth.learnedWords, growth.knownWords, turn])
  // 첫 답을 고른 문제는 「다음 낱말」까지 그대로 둔다 — 기록 뒤 낱말 기록이 새로 와도 풀던 문제가 바뀌지 않게
  const [pinned, setPinned] = useState<{ turn: number; quiz: RecallQuiz } | null>(null)
  const quiz = pinned && pinned.turn === turn ? pinned.quiz : live
  const [record, setRecord] = useState<{ turn: number; word: string } | null>(null)
  const [charade, setCharade] = useState<Charade | null>(null)
  const [moving, setMoving] = useState(false)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    if (!moving) return
    const timer = setTimeout(() => setMoving(false), ACTION_MS)
    return () => clearTimeout(timer)
  }, [moving, charade?.n])
  if (!quiz) return null
  const done = solved > 0
  const act = wordAct(quiz.word, companionId)
  const show = (kind: Charade['kind']) => {
    if (!act) return
    setCharade(prev => ({ act, kind, n: (prev?.n ?? 0) + 1 })); setMoving(true)
    if (kind === 'joy') onAct?.(act.action)
  }
  const ask = () => playWordClip(PLAY_WORDS[quiz.word]?.audio, quiz.prompt.en)
  const pick = (word: string) => {
    if (done) return
    // 이 문제의 첫 답만 보낸다(다시 고른 답은 보내지 않는다). 보기 수(shown)도 함께 — 판정은 서버가 한다
    if (!pinned || pinned.turn !== turn) {
      setPinned({ turn, quiz })
      if (recall) {
        const at = { turn, word: quiz.word }
        void recall(quiz.word, word, quiz.options).then(result => { if (alive.current && result !== null) setRecord(at) })
      }
    }
    if (isRecalled(quiz, word)) {
      setSolved(count => count + 1); sfx('correct')
      speakEnglish(act ? `Yes! ${act.phrase.en}` : `Yes! ${quiz.word}!`)
      show('joy')
    } else {
      setMissed(prev => prev.includes(word) ? prev : [...prev, word]); sfx('retry')
      show('hint')
    }
  }
  const next = () => {
    const after = turn + 1
    setTurn(after); setMissed([]); setSolved(0); setPinned(null); setCharade(null); setMoving(false)
    const coming = recallLine({ learnedWords: growth.learnedWords, knownWords: growth.knownWords }, after, PLAY_WORDS)
    if (coming) playWordClip(PLAY_WORDS[coming.word]?.audio, coming.prompt.en)
  }
  const recorded = record !== null && record.turn === turn && record.word === quiz.word
  const shownCharade = charade && charade.act.word === quiz.word ? charade : null
  return <section className="play-recall" aria-labelledby="play-recall-title" data-solved={done || undefined} data-show={quiz.show} lang="en" style={color ? { '--cp-color': color } as React.CSSProperties : undefined}>
    <h4 id="play-recall-title" className="break-keep"><Sparkles size={20} aria-hidden="true" /> Memory game</h4>
    <div className="play-recall-talk">
      {petArt && <span className="play-recall-pet" data-joy={(done && !shownCharade) || undefined} data-act={(moving && shownCharade?.act.action) || undefined} key={shownCharade?.n ?? 0} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={petArt} alt="" draggable={false} />
      </span>}
      <p className="play-recall-bubble">
        {shownCharade?.kind === 'joy'
          ? <><b lang="en">{shownCharade.act.phrase.en}</b><small className="break-keep">{petName} acts out <q>{quiz.word}</q>!</small></>
          : <><b lang="en">Remember <u>{quiz.word}</u>?</b><small className="break-keep">{shownCharade?.kind === 'hint' ? `Watch ${petName} for a hint. Then pick again.` : 'Listen, then pick the picture.'}</small></>}
      </p>
      <button type="button" className="play-recall-say" onClick={ask} aria-label={`Hear ${quiz.word} again`}><Volume2 size={20} aria-hidden="true" /></button>
    </div>
    <ul className="play-recall-choices" aria-label={`Pick the picture for ${quiz.word}`}>
      {quiz.options.map((word, index) => {
        const entry = PLAY_WORDS[word]
        const right = done && word === quiz.word
        return <li key={word}>
          <button
            type="button"
            data-missed={missed.includes(word) || undefined}
            data-yes={right || undefined}
            aria-disabled={done && !right ? true : undefined}
            onClick={() => pick(word)}
            data-choice={index + 1}
            data-word={word}
            aria-label={`Picture ${index + 1}${missed.includes(word) ? ' — not this one' : right ? ' — yes!' : ''}`}
          >
            <span className="play-recall-art" aria-hidden="true"><KidsFigure word={entry} size={96} /></span>
            {missed.includes(word) && <small className="break-keep">Not this one</small>}
            {right && <span key={solved} className="play-recall-spark" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>}
          </button>
        </li>
      })}
    </ul>
    <p className="play-recall-status break-keep" role="status">{done
      ? <><Check size={16} aria-hidden="true" /> Yes! That is <q lang="en">{quiz.word}</q>. You remembered!</>
      : missed.length > 0 ? 'Try again. You lose nothing.' : 'Pick the picture.'}
      {recorded && <span className="play-recall-record"><BookmarkCheck size={16} aria-hidden="true" />Saved</span>}
    </p>
    {done && <button type="button" className="play-recall-next break-keep" onClick={next}>Next word</button>}
    <p className="play-recall-note break-keep">{recall
      ? 'Your first pick is saved, like review. No coins here.'
      : 'Just practice. No coins here.'}</p>
  </section>
}
