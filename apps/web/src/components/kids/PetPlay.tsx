// apps/web/src/components/kids/PetPlay.tsx
'use client'
// 동료와 직접 노는 짧은 놀이 — 장난감 놀이(끌어서 던지기·굴리기·물통에 넣기·별 긋기, 키보드 대안 포함)와 「영어로 부르기」 명령 카드(누르기 · 말해서 부르기).
// 장난감 놀이는 차례마다 영어 지시 한 줄(「Throw it far!」 등)을 소리로 들려주고, 공·털실은 지시에 따라 목표 거리가 바뀐다.
// 한 판은 10초 안에 끝난다. 성장·숙달·기분·금화에 산입하지 않는다. 움직임은 transform/opacity 만 쓰고, 동작 줄이기에서는 페이드만 남긴다.
// 규칙·좌표 계산: lib/play-content/pet-play.ts
import { Check, Ear, Megaphone, Mic, MicOff, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import {
  ACTION_MS, BALL_HOME, chaserX, clampPoint, commandsFor, DUCK_FLOAT, DUCK_HOME, FETCH_STEPS, heardCommand, inZone, isHeard, landingFor, listenTarget, matchesOrder, nextPower, nextStar,
  ORDER_PRAISE, PET_HOME, POWER_LABEL, rolledOut, rollStep, rollTo, STAR_POINTS, starHit, THROW_POWERS, throwLanding, TOY_GAMES, TOY_GOODBYE_MS, TOY_SESSION_MS, toyOrder, TUB, yarnGoal, YARN_START, yarnSpin,
  type PetAction, type PetCommand, type Point, type ThrowPower, type ToyId,
} from '@/lib/play-content/pet-play'
import type { CompanionId } from '@/lib/play-content/companions'
import type { Phrase } from '@/lib/play-content/companion-phrases'
import { sfx } from '@/lib/play-content/sfx'
import { speakEnglish } from '@/lib/play-content/speak'
import { createRecognizer, isSpeechRecognitionSupported, type Recognizer } from '@/lib/workspace/speech-recognition'
import { voiceCommandsEnabled } from '@/lib/play-device/voice-commands'
import './play-pet-play.css'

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

/** 받침에 맞춘 조사(와/과, 가/이) — 한글이 아니면 받침 없음으로 본다 */
function josa(word: string, withFinal: string, withoutFinal: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00
  return code >= 0 && code <= 11171 && code % 28 ? withFinal : withoutFinal
}

const GOT_IT: Phrase = { en: 'Got it!', ko: '잡았다!' }
const SPLASH: Phrase = { en: 'Splash!', ko: '첨벙!' }
const BYE: Phrase = { en: 'That was fun!', ko: '정말 재밌었어!' }

type Phase = 'ready' | 'drag' | 'fly' | 'chase' | 'back' | 'cheer'

/** 장난감 놀이 한 판(10초 이내). 끝나면 onClose — 기록·금화·성장은 건드리지 않는다 */
export function PetToyPlay({ toy, petArt, petName, color, onClose }: { toy: ToyId; petArt: string; petName: string; color: string; onClose: () => void }) {
  const game = TOY_GAMES[toy]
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

  // 한 판 길이 제한 — 끝 인사까지 10초 안
  useEffect(() => {
    // 열리면 바로 놀 수 있게 첫 장난감(별 놀이는 첫 별)에 초점을 둔다 — 화면도 그 자리로 온다
    field.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const timer = setTimeout(() => setEnded(true), TOY_SESSION_MS)
    return () => clearTimeout(timer)
  }, [])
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
    if (Math.hypot(at.point.x - current.from.x, at.point.y - current.from.y) > 0.03) current.moved = true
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
    else if (toy === 'duck') { if (inZone(at.point, TUB)) duckIntoTub(); else setItem(DUCK_HOME) }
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
    ? `공 던지기 — ${order.target ? `지시 ${POWER_LABEL[order.target]}, ` : ''}지금 거리 ${POWER_LABEL[power]}. 끌었다 놓거나 Enter 로 던져요`
    : toy === 'yarn' ? `털실 굴리기 — ${order.target === 'near' ? '가운데 선까지' : '끝 선까지'} 끌거나 오른쪽 화살표로 굴려요`
      : floating ? '오리 누르기 — 꽥!' : '오리를 물통에 넣기'

  return <div className="play-toy" role="group" aria-labelledby={`play-toy-title-${toy}`} data-ended={ended || undefined} style={{ '--cp-color': color } as React.CSSProperties}>
    <div className="play-toy-head">
      <p id={`play-toy-title-${toy}`} className="break-keep"><b>{petName}{josa(petName, '과', '와')} {game.title}</b><small>{game.how}</small></p>
      <button type="button" className="play-toy-close break-keep" onClick={() => close.current()}><X size={18} aria-hidden="true" />그만 놀기</button>
    </div>
    <p className="play-toy-order" aria-live="polite" data-ended={ended || undefined}>
      <button type="button" className="play-toy-order-say" onClick={() => speakEnglish(order.en)} aria-label={`지시 다시 듣기 — ${order.en}`}><Volume2 size={20} aria-hidden="true" /></button>
      <b lang="en">{order.en}</b>
      <small className="break-keep">{order.ko}</small>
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
      <span className="play-toy-clock" aria-hidden="true"><i /></span>
      {toy === 'ball' && phase === 'ready' && <span className="play-toy-marks" aria-hidden="true">{THROW_POWERS.map(entry => <i key={entry} data-on={entry === power || undefined} data-target={entry === order.target || undefined} style={{ '--mx': `${landingFor(entry).x * 100}%` } as React.CSSProperties} />)}</span>}
      {toy === 'yarn' && <span className="play-toy-goal" data-near={order.target === 'near' || undefined} style={{ '--goal': `${goal * 100}%` } as React.CSSProperties} aria-hidden="true" />}
      {toy === 'duck' && <span className="play-toy-tub" data-full={floating || undefined} aria-hidden="true"><i /></span>}
      {toy === 'wand' && <svg className="play-toy-star-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <polygon points={STAR_POINTS.map(point => `${point.x * 100},${point.y * 100}`).join(' ')} />
      </svg>}
      {toy === 'wand' && STAR_POINTS.map((point, index) => <At key={index} at={point}>
        <button type="button" className="play-toy-star" data-lit={lit[index] || undefined} data-next={following === index || undefined} onClick={() => lightStar(index)} aria-pressed={lit[index]} aria-label={`별 ${index + 1}번${lit[index] ? ' — 켜졌어요' : ' 켜기'}`}>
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
        {say && <span key={say.n} className="play-toy-bubble break-keep" lang="en"><b>{say.phrase.en}</b><small lang="ko">{say.phrase.ko}</small></span>}
      </p>
    </div>
    <div className="play-toy-foot">
      {toy === 'ball' && <div className="play-toy-power" role="group" aria-label="던질 거리">
        {THROW_POWERS.map(entry => <button key={entry} type="button" aria-pressed={entry === power} data-target={entry === order.target || undefined} disabled={phase !== 'ready'} onClick={() => { setPower(entry); throwBall(landingFor(entry), entry) }} className="break-keep">{POWER_LABEL[entry]}</button>)}
      </div>}
      {toy === 'wand' && <span className="play-toy-count break-keep">별 {litCount}/{STAR_POINTS.length}</span>}
      <span className="play-toy-rounds" aria-label={`${game.rounds}번 중 ${done}번 했어요`}>{Array.from({ length: game.rounds }, (_, index) => <i key={index} data-on={index < done || undefined} aria-hidden="true">{index < done && <Check size={14} />}</i>)}</span>
      <small className="play-toy-keys break-keep">{game.keys}</small>
    </div>
  </div>
}

/** 음성 인식을 이 기기에서 쓸 수 없게 된 오류(권한 거부·마이크 없음 등) — 이후로는 카드로만 부른다 */
const VOICE_BLOCKED = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported'])
/** 한 번 듣는 최대 길이 — 넘으면 조용히 멈춘다 */
export const VOICE_LISTEN_MS = 7_000

type VoiceState = { state: 'listening' | 'heard' | 'again' | 'cards'; said: string; n: number; action?: PetAction }

/**
 * 「영어로 부르기」: 카드를 고르면 영어로 들려주고 동료가 그 동작을 한다. 음성 인식(en-US)이 되는 기기에서는 「말해서 부르기」로
 * 아이가 직접 말하면, 인식된 글에 명령의 핵심 낱말이 있을 때 동료가 움직인다(채점·저장·성장 산입 없음, 녹음 파일을 만들지 않는다).
 * 마이크 권한은 그 버튼을 누를 때만 묻는다. 「듣고 맞히기」는 소리만 듣고 카드를 고른다.
 */
export function PetCommandPlay({ companionId, petName, onAct }: { companionId: CompanionId; petName: string; onAct: (action: PetAction) => void }) {
  const commands = commandsFor(companionId)
  const [mode, setMode] = useState<'call' | 'listen'>('call')
  const [turn, setTurn] = useState(0)
  const [result, setResult] = useState<{ kind: 'yes' | 'again'; picked: PetAction; n: number } | null>(null)
  const [missed, setMissed] = useState<PetAction[]>([])
  const target = listenTarget(turn, commands)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!busy) return
    const timer = setTimeout(() => setBusy(false), ACTION_MS)
    return () => clearTimeout(timer)
  }, [busy])

  // 말해서 부르기 — 브라우저 음성 인식은 소리를 브라우저 회사 서버로 보낼 수 있어 보호자가 켠 기기에서만 보인다(기본 끔).
  // 지원 여부는 화면이 뜬 뒤에 본다(서버 그리기와 어긋나지 않게). 여기서는 권한을 묻지 않는다
  const [canTalk, setCanTalk] = useState(false)
  const [voice, setVoice] = useState<VoiceState | null>(null)
  const recognizer = useRef<Recognizer | null>(null)
  const act = useRef(onAct)
  act.current = onAct
  useEffect(() => {
    setCanTalk(voiceCommandsEnabled() && isSpeechRecognitionSupported())
    return () => { recognizer.current?.abort(); recognizer.current = null }
  }, [])
  useEffect(() => {
    if (voice?.state !== 'listening') return
    const timer = setTimeout(() => recognizer.current?.stop(), VOICE_LISTEN_MS)
    return () => clearTimeout(timer)
  }, [voice?.state, voice?.n])
  const stopTalking = () => { recognizer.current?.abort(); setVoice(null) }
  const talk = () => {
    if (voice?.state === 'listening') { recognizer.current?.stop(); return }
    try { window.speechSynthesis?.cancel() } catch { /* 음성 출력 없음 */ }
    const rec = recognizer.current ?? (recognizer.current = createRecognizer('en-US'))
    const n = (voice?.n ?? 0) + 1
    let handled = false
    const hear = (text: string): boolean => {
      if (handled) return true
      const hit = heardCommand(text, commands)
      if (!hit) return false
      handled = true
      setVoice({ state: 'heard', said: text, n, action: hit.action })
      act.current(hit.action); sfx('correct')
      rec.stop()
      return true
    }
    setVoice({ state: 'listening', said: '', n })
    const started = rec.start({
      onInterim: text => { if (!hear(text)) setVoice(prev => prev && prev.n === n && prev.state === 'listening' ? { ...prev, said: text } : prev) },
      onFinal: text => { hear(text) },
      onError: error => { if (VOICE_BLOCKED.has(error)) { handled = true; setCanTalk(false); setVoice({ state: 'cards', said: '', n }) } },
      onEnd: () => { setVoice(prev => prev && prev.n === n && prev.state === 'listening' ? { ...prev, state: 'again' } : prev) },
    })
    if (!started) { setCanTalk(false); setVoice({ state: 'cards', said: '', n }) }
  }

  const call = (command: PetCommand) => { speakEnglish(command.en); onAct(command.action); sfx('tap') }
  const listen = () => { speakEnglish(target.en) }
  const pick = (command: PetCommand) => {
    if (busy) return
    if (isHeard(target, command)) {
      setResult(prev => ({ kind: 'yes', picked: command.action, n: (prev?.n ?? 0) + 1 }))
      onAct(command.action); sfx('correct'); setBusy(true)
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
  const subject = `${petName}${josa(petName, '이', '가')}`

  return <section className="play-command" aria-labelledby="play-command-title">
    <h4 id="play-command-title" className="break-keep"><Megaphone size={20} aria-hidden="true" /> 영어로 부르기</h4>
    <div className="play-command-modes" role="group" aria-label="부르기 놀이 방법">
      <button type="button" aria-pressed={mode === 'call'} onClick={() => switchMode('call')} className="break-keep"><Megaphone size={18} aria-hidden="true" />내가 부르기</button>
      <button type="button" aria-pressed={mode === 'listen'} onClick={() => switchMode('listen')} className="break-keep"><Ear size={18} aria-hidden="true" />듣고 맞히기</button>
    </div>
    {mode === 'listen'
      ? <div className="play-command-listen">
          <button type="button" className="play-command-replay break-keep" onClick={listen}><Volume2 size={20} aria-hidden="true" />다시 듣기</button>
          <p className="break-keep" role="status">{result?.kind === 'yes'
            ? <><Check size={16} aria-hidden="true" /> 맞았어요! {subject} 해요. 다음 말을 들어 보세요</>
            : result?.kind === 'again' ? '다시 들어 볼까요? 천천히 들려줄게요' : '무슨 말인지 듣고 카드를 골라요'}</p>
        </div>
      : <>
          <p className="play-command-how break-keep">{canTalk
            ? <>카드를 누르면 영어로 들려줘요. 「말해서 부르기」를 누르고 카드의 영어를 직접 말하면 {subject} 듣고 움직여요</>
            : <>카드를 누르면 영어로 불러요. {subject} 듣고 움직여요</>}</p>
          {canTalk && <div className="play-command-talk" data-listening={listening || undefined}>
            <button type="button" className="play-command-mic break-keep" aria-pressed={listening} onClick={talk}>
              {listening ? <MicOff size={22} aria-hidden="true" /> : <Mic size={22} aria-hidden="true" />}{listening ? '그만 듣기' : '말해서 부르기'}
            </button>
            {listening && <span className="play-command-ear" aria-hidden="true"><i /><i /><i /></span>}
          </div>}
          {voice && <p className="play-command-voice break-keep" role="status" data-state={voice.state}>
            {voice.state === 'listening'
              ? voice.said ? <>들리는 말 <q lang="en">{voice.said}</q></> : <>듣고 있어요. 카드의 영어를 크게 말해 보세요</>
              : voice.state === 'heard'
                ? <><Check size={16} aria-hidden="true" /> <q lang="en">{voice.said}</q> — {subject} 알아들었어요!</>
                : voice.state === 'again'
                  ? <>{subject} 귀를 쫑긋 세웠어요. 한 번 더 말하거나 카드를 눌러 불러요</>
                  : <>지금은 카드를 눌러서 불러요</>}
          </p>}
        </>}
    <ul className="play-command-cards">
      {commands.map(command => <li key={command.action}>
        <button
          type="button"
          data-action={command.action}
          data-missed={(mode === 'listen' && missed.includes(command.action)) || undefined}
          data-yes={(mode === 'listen' && result?.kind === 'yes' && result.picked === command.action) || (mode === 'call' && heardAction === command.action) || undefined}
          onClick={() => mode === 'call' ? call(command) : pick(command)}
          aria-label={mode === 'call' ? `${command.en} — ${command.ko} 부르기` : `${command.en} 고르기`}
        >
          <b lang="en">{command.en}</b>
          {mode === 'call' && <small className="break-keep">{command.ko}</small>}
          {mode === 'listen' && missed.includes(command.action) && <small className="break-keep">이건 아니에요</small>}
        </button>
      </li>)}
    </ul>
    <p className="play-command-note break-keep">부르기 놀이는 기분·성장에 더해지지 않아요. 말한 소리는 저장하지 않아요. 마음껏 불러 보세요.</p>
  </section>
}
