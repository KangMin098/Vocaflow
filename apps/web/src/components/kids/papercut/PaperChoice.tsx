// apps/web/src/components/kids/papercut/PaperChoice.tsx
// 듣고 고르기 — 「보기도 장면 안에」(PLAY_ART_DIRECTION_DESIGN §5.3). 보기는 흰 네모 카드가 아니라 그루터기 위에 서 있는 종이 물건이다.
// 판정·기록·도움 사다리는 ChoiceActivity 가 그대로 갖는다 — 이 화면은 그 상태를 받아 모습만 그린다.
'use client'
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useHoldScene } from './game-art/hold'
import { KidsFigure } from '../KidsFigure'
import type { OfKind } from '../activities/types'
import { CutButton, CutPaper } from './CutPaper'
import { cutPath, seedOf } from './cut-shapes'
import { fold, wobble } from './PapercutRoot'
import { useHeroName } from './motion/cast/hero-name'
import { Bush, CloudPuff, Flower, HornBird, Hill, PaperMoon, PaperStar, PaperSun, PipFigure, Stump, type PipState } from './art'
import { PaperCutWord } from './PaperCutWord'
import './paper-word-motion.css'
import { wordCount, wordMotion } from './motion/word-motion'
import { ArtScene, artSceneAttrs, gameAsset, useGameArtOn } from './game-art/context'
import { useActivityStage } from './game-art/use-activity-stage'
import { useRegisterActiveScene } from './game-art/active-scene'
import { useMouthPose } from './game-art/lipsync'
import { wordArtScreen } from './game-art/word-art'
import { usePrewarm } from './game-art/prewarm'
import { SCENE_ART } from './game-art/scenes'
import { sfx, sfxStep } from '@/lib/play-content/sfx'
import './paper-activity.css'

export type ChoiceState = 'idle' | 'retry' | 'out' | 'hint' | 'solved'
export type SceneChange = 'sun' | 'moon' | 'stars' | 'clouds' | 'bushes' | 'flowers'

const SCENE_WORDS: Record<Exclude<SceneChange, 'flowers'>, readonly string[]> = {
  sun: ['sun', 'sunny', 'day', 'morning', 'hot', 'yellow'],
  moon: ['moon', 'night', 'dark', 'sleep', 'bed', 'owl'],
  stars: ['star', 'stars', 'sky', 'twinkle', 'wish'],
  clouds: ['cloud', 'clouds', 'rain', 'wind', 'kite', 'bird', 'fly'],
  bushes: ['tree', 'leaf', 'leaves', 'bush', 'grass', 'green', 'plant', 'seed', 'frog', 'bug'],
}

/** 맞힌 낱말이 장면을 어떻게 바꾸는가 — 맞는 변화가 없으면 꽃이 핀다(지시 C.3). */
export function sceneChangeOf(word: string): SceneChange {
  const w = word.trim().toLowerCase()
  for (const [change, words] of Object.entries(SCENE_WORDS) as [Exclude<SceneChange, 'flowers'>, readonly string[]][]) {
    if (words.includes(w)) return change
  }
  return 'flowers'
}

/** 땅처럼 넓은 면은 흔들지 않고 살짝 눌렸다 올라온다(+ 종이 소리). */
export function press(el: HTMLElement | null): void {
  if (!el) return
  el.classList.remove('pc-ground-press')
  void el.offsetWidth
  el.classList.add('pc-ground-press')
  sfx('paper-tick')
}

/** 낱말 그림을 오린 모양으로 — 네모 그림 대신 보기와 같은 조약돌 윤곽(가면은 크기를 따라 늘어난다). */
function maskOf(seed: number): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='${cutPath('pebble', 100, 100, seed + 7)}'/></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}

export const LETTER_START_MS = 600
export const LETTER_STEP_MS = 260
/** 맞힌 뒤 낱말 소리를 내는 때(ms) — 마지막 글자가 선 뒤 */
export function wordSpeakAt(word: string): number { return LETTER_START_MS + Math.max(0, word.length - 1) * LETTER_STEP_MS + 300 }
/** 핍 — 맞으면 환호(ms) · 틀리면 고개 젓기(ms) · 처음 가리키기(ms) · 조용하면 다시 가리키기(ms) */
export const PIP_CHEER_MS = 1600
export const PIP_SHAKE_MS = 900
export const PIP_INTRO_MS = 2400
export const PIP_IDLE_MS = 5000
/** 처음 안내가 끝난 뒤 낱말 소리까지 쉼(ms) */
export const FIRST_WORD_GAP_MS = 350

/** 나팔새 옆 핍의 자세 — 맞힌 낱말 소리가 나면 글자를 가리키며 함께 말하기(show + 입·깃), 소리가 나면 귀 기울이기(listen), 맞으면 환호, 틀리면 갸웃, 시작·5초 조용하면 그루터기를 가리킨다. */
export function choicePipState({ cheering, shaking, speaking, prompting, saying = false }: { cheering: boolean; shaking: boolean; speaking: boolean; prompting: boolean; saying?: boolean }): PipState {
  if (saying) return 'show'
  if (cheering) return 'cheer'
  // 틀리면 갸웃(고개 기울여 생각 — 시간표 CHOOSE_WRONG 의 pip-tilt). 고개 젓기는 아이를 나무라는 것처럼 읽혔다(독립 채점 r2 「갸웃」)
  if (shaking) return 'look'
  if (speaking) return 'listen'
  if (prompting) return 'point'
  return 'idle'
}

/** 소리 = 그림: 나팔새 소리가 나는 동안만 나팔에서 오린 종이 소리 물결 셋이 팔랑이며 나온다(실제 재생 상태로 켜고 끈다). */
/** 흔들 자리: 왼 나무 잎 · 오른 나무 잎 · 구름 셋(가림 그림 /kids/papercut/stage-stump-sway-*.png) */
const SWAY_PARTS = ['l', 'r', 'c'] as const

function SoundWaves() {
  return (
    <span className="pc-waves" aria-hidden="true">
      {[0, 1, 2].map(i => (
        <svg key={i} className={`pc-wave pc-wave-${i}`} viewBox="0 0 32 60" aria-hidden="true" focusable="false">
          {/* 두툼한 종이 호(r3 모션 채점: 얇은 호가 프레임에서 안 보였다) */}
          <path d="M3 4 Q24 30 3 56 Q12 59 15 54 Q33 30 15 6 Q12 1 3 4 Z" fill="var(--pc-accent)" />
          <path d="M3 4 Q22 30 3 56" fill="none" stroke="var(--pc-edge-light)" strokeWidth="1.5" />
        </svg>
      ))}
    </span>
  )
}

/** 누르면 흔들리고 종이 소리만 나는 장면 그림(화면 읽기에는 숨김 — 갈 곳이 아니다). */
function Prop({ className, children, sound = 'paper-tick' }: { className: string; children: ReactNode; sound?: Parameters<typeof sfx>[0] }) {
  return <span className={`pc-prop ${className}`} aria-hidden="true" onPointerDown={event => wobble(event.currentTarget, sound)}>{children}</span>
}

export interface PaperChoiceProps {
  activity: OfKind<'listen'>
  answer: string
  promptRef: RefObject<HTMLButtonElement>
  /** 낱말 소리가 나오는 중(나팔새가 노래한다) */
  speaking: boolean
  onReplay: () => void
  /** 안내 소리가 나오는 중 — 핍도 귀 기울인다 */
  instructionSpeaking?: boolean
  /** 핍을 누르면 안내를 다시 듣는다 */
  onInstruction?: () => void
  /** 지금 소리의 재생 위치(초) — 글자가 소리를 따라 연기한다 */
  audioPosition?: () => number
  onChoose: (value: string) => void
  stateOf: (value: string) => ChoiceState
  solved: boolean
  hinting: boolean
  mistakes: number
  lastChoice: string | null
  /** 화면 읽기 상태 문장(보이지 않는다) */
  status: string
  /** 다 풀면 나오는 다음 단추(기존 Next — 두 번 보내기 막음 그대로) */
  next: ReactNode
}

function PaperChoiceScene({ activity, answer, promptRef, speaking, onReplay, instructionSpeaking = false, onInstruction, audioPosition, onChoose, stateOf, solved, hinting, mistakes, status, next }: PaperChoiceProps) {
  const heroName = useHeroName()
  const artOn = useGameArtOn()
  const standees = useRef(new Map<string, HTMLButtonElement>())
  const replayRef = useRef(onReplay)
  useEffect(() => { replayRef.current = onReplay })
  const change = sceneChangeOf(answer)
  // 게임 그림 무대(그루터기 들판) — 있으면 언덕·덤불·땅·그루터기 SVG 대신 한 장 그림 위에 보기를 얹는다
  const { stage, onStageError } = useActivityStage('choose')
  // 틀리면 고른 그 보기만 고개를 숙이듯 접힌다 — 고르는 그 순간, 틀린 보기 요소에만(맞힌 보기는 절대 접지 않는다).
  // 그 뒤로는 접힌 채 누워 있다(회색 종이, 빨간 × 없음).
  const pick = (value: string, el: HTMLButtonElement) => {
    sfx('paper-tick')
    if (value !== answer) { fold(el); sfx('paper-swish') }
    onChoose(value)
  }
  // 맞으면 세상이 바뀐다 — 누른 종이 소리 한 번 뒤, 낱말 글자가 하나씩 일어서며 5음 사다리를 오른다.
  // 효과음 상한(1초에 4개) 안에서 글자 음이 모두 나도록 600ms 부터 260ms 간격(따로 내는 정답 소리 없음).
  useEffect(() => {
    if (!solved) return
    const timers = [...answer].map((_, i) => window.setTimeout(() => sfxStep('paper-tick', i % 5), LETTER_START_MS + i * LETTER_STEP_MS))
    // 글자가 다 선 뒤 낱말 소리를 한 번 — 글자가 그 소리를 연기한다(늘어나기·튀기·떨기)
    timers.push(window.setTimeout(() => replayRef.current(), wordSpeakAt(answer)))
    return () => timers.forEach(t => window.clearTimeout(t))
  }, [solved, answer])

  // 핍의 연기 — 실제 재생 상태(낱말·안내)와 판정 결과로만 바뀐다
  const anySpeaking = speaking || instructionSpeaking
  const [cheering, setCheering] = useState(false)
  const [shaking, setShaking] = useState(false)
  const [prompting, setPrompting] = useState(true)
  useEffect(() => {
    if (!solved) return
    setCheering(true)
    const t = window.setTimeout(() => setCheering(false), PIP_CHEER_MS)
    return () => window.clearTimeout(t)
  }, [solved])
  useEffect(() => {
    if (!mistakes) return
    setShaking(true)
    const t = window.setTimeout(() => setShaking(false), PIP_SHAKE_MS)
    return () => window.clearTimeout(t)
  }, [mistakes])
  useEffect(() => {
    const t = window.setTimeout(() => setPrompting(false), PIP_INTRO_MS)
    return () => window.clearTimeout(t)
  }, [])
  useEffect(() => {
    if (anySpeaking || solved) return
    const t = window.setTimeout(() => setPrompting(true), PIP_IDLE_MS)
    return () => { window.clearTimeout(t); setPrompting(false) }
  }, [anySpeaking, solved, mistakes])
  // r5 §3 — 처음 안내가 끝나면 낱말 소리를 한 번 들려준다(안내에는 낱말이 없다): 첫 소리부터 나팔새 물결 + 핍 귀 기울이기가 보인다.
  // 한 활동에 한 번 · 이미 고르기 시작했거나 맞혔으면 내지 않는다
  const firstWord = useRef(false)
  const wasInstructing = useRef(false)
  const mistakesRef = useRef(mistakes)
  mistakesRef.current = mistakes
  useEffect(() => {
    const was = wasInstructing.current
    wasInstructing.current = instructionSpeaking
    if (!was || instructionSpeaking || firstWord.current || solved || mistakesRef.current) return
    firstWord.current = true
    const t = window.setTimeout(() => { if (!mistakesRef.current) replayRef.current() }, FIRST_WORD_GAP_MS)
    return () => window.clearTimeout(t)
  }, [instructionSpeaking, solved])
  const saying = solved && speaking
  const pip = choicePipState({ cheering, shaking, speaking: anySpeaking, prompting: prompting && !solved, saying })
  // 핍이 말하는 동안(안내 · 맞힌 낱말 따라 말하기) 입이 움직인다 — 게임 그림의 입 셋이 있을 때만
  const mouth = useMouthPose(instructionSpeaking || saying)
  // 시작 화면·앞 화면을 이 화면 그림이 풀릴 때까지 붙잡는다 — 그 사이 빈 그루터기·크림 바탕 0(r5 §1)
  const self = useRef<HTMLDivElement>(null)
  useHoldScene(self)
  // r9: 마침 화면 바탕(섬 1 새벽 하늘·풀밭)을 고르는 동안 받아 풀어 둔다 — 마지막 문항 뒤 앞 화면을 붙잡는 시간이 짧아진다
  // r10: 바탕 둘만이 아니라 마침 화면 그림 전부(+ 빈 책장) — 붙잡기가 기다리는 그림 풀기 몫을 고르는 동안 끝내 둔다
  usePrewarm(artOn ? COMPLETE_ART.map(k => gameAsset(k)?.src) : [], 1200)

  return (
    <div ref={self} className="pc-choice" {...artSceneAttrs('choose', artOn)} data-count={activity.choices.length} data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'} data-hinting={hinting || undefined} data-scene-change={solved ? change : undefined}
      data-word-motion={solved ? wordMotion(answer) : undefined}
      data-listening={anySpeaking || undefined}
      style={{ ['--pc-n' as string]: activity.choices.length, ['--wm-n' as string]: wordCount(answer), ['--wm-color' as string]: WORD_COLORS[answer] ?? '#ffd34e' }}>
      {stage && <img className="pc-choice-stage" src={stage.src} width={stage.w} height={stage.h} alt="" draggable={false} data-game-layer={stage.key} aria-hidden="true" onError={onStageError} onPointerDown={event => press(event.currentTarget)} />}
      {/* 그림에 박힌 나무 잎·구름이 바람에 흔들린다(r3 모션 채점) — 같은 그림을 잎·구름 자리만 남겨(가림 그림) 겹쳐 아주 조금 움직인다. 누름은 아래 무대가 받는다 */}
      {stage?.key === 'stage-stump-island1' && SWAY_PARTS.map(part => <img key={part} className={`pc-choice-stage pc-choice-sway pc-choice-sway-${part}`} src={stage.src} width={stage.w} height={stage.h} alt="" draggable={false} aria-hidden="true" />)}
      {/* 먼 층: 하늘 · 구름 · (맞히면) 해/달/별/구름 */}
      <div className="pc-layer pc-layer-far">
        {!stage && <Prop className="pc-sized pc-choice-cloud pc-choice-cloud-a pc-stand"><CloudPuff /></Prop>}
        {!stage && <Prop className="pc-sized pc-choice-cloud pc-choice-cloud-b pc-stand"><CloudPuff /></Prop>}
        {solved && change === 'sun' && <Prop className="pc-sized pc-sky-change pc-sky-sun" sound="paper-flap"><PaperSun /></Prop>}
        {solved && change === 'moon' && <Prop className="pc-sized pc-sky-change pc-sky-moon" sound="paper-flap"><PaperMoon /></Prop>}
        {solved && change === 'stars' && [0, 1, 2].map(i => <Prop key={i} className={`pc-sized pc-sky-change pc-sky-star pc-sky-star-${i}`} sound="paper-flap"><PaperStar /></Prop>)}
        {solved && change === 'clouds' && [0, 1].map(i => <Prop key={i} className={`pc-sized pc-sky-change pc-sky-cloud pc-sky-cloud-${i}`} sound="paper-flap"><CloudPuff /></Prop>)}
      </div>
      {/* 가운데 층: 겹친 종이 언덕 둘 · 덤불 */}
      <div className="pc-layer pc-layer-mid">
        {!stage && <Prop className="pc-sized pc-choice-hill pc-choice-hill-a pc-stand"><Hill /></Prop>}
        {!stage && <Prop className="pc-sized pc-choice-hill pc-choice-hill-b pc-stand" ><Hill /></Prop>}
        {!stage && <Prop className="pc-sized pc-choice-bush pc-stand"><Bush /></Prop>}
        {solved && change === 'bushes' && [0, 1, 2].map(i => <Prop key={i} className={`pc-sized pc-sky-change pc-grow-bush pc-grow-bush-${i}`}><Bush /></Prop>)}
      </div>
      {/* 가까운 층: 땅 · 큰 그루터기 · 그 위에 서 있는 보기 */}
      {!stage && <div className="pc-choice-ground" aria-hidden="true" onPointerDown={event => press(event.currentTarget)}><CutPaper kind="strip" seed={11} fill="var(--pc-ground)" aspect={6} lift={1} straight className="pc-choice-ground-paper" /></div>}
      {solved && change === 'flowers' && [0, 1, 2, 3, 4].map(i => <Prop key={i} className={`pc-sized pc-sky-change pc-bloom pc-bloom-${i}`}><Flower /></Prop>)}
      {!stage && <Prop className="pc-sized pc-choice-stump pc-stand"><Stump /></Prop>}

      <button ref={promptRef} type="button" className="pc-touch pc-sized pc-choice-replay pc-stand" style={{ ['--pc-stand-i' as string]: 3 }} data-speaking={speaking} aria-label="낱말 다시 듣기" onClick={event => { wobble(event.currentTarget, 'paper-tick'); onReplay() }}>
        <HornBird singing={speaking} />
        {speaking && <SoundWaves />}
      </button>
      {/* 핍 — 나팔새 옆에 서서 함께 귀 기울인다. 누르면 안내를 다시 듣는다(안내 다시 듣기는 핍뿐) */}
      {/* 서는 움직임(.pc-stand)은 바깥 틀에, 환호 뜀은 단추에 — 자세가 바뀌어도 서는 움직임이 다시 돌지 않는다(사라짐 방지) */}
      <span className="pc-choice-pip-slot pc-stand" style={{ ['--pc-stand-i' as string]: 4 }}>
        <button type="button" className="pc-touch pc-sized pc-choice-pip" data-pip={pip} data-saying={saying || undefined} data-speaking={instructionSpeaking}
          aria-label={`${heroName} 안내 다시 듣기`} aria-pressed={instructionSpeaking} onClick={event => { wobble(event.currentTarget, 'paper-flap'); onInstruction?.() }}>
          <PipFigure state={pip} pose={mouth} />
        </button>
      </span>

      <div className="pc-choice-standees">
        {/* 3차 §1: 게임 그림 켬 + 이 화면 보기가 모두 종이 공예 그림일 때만 바꾼다(하나라도 없으면 화면 전체 옛 그림 — 섞지 않는다) */}
        {(() => { const screenArt = wordArtScreen(activity.choices.map(choice => choice.word), artOn); return activity.choices.map((word, i) => {
          const state = stateOf(word.word)
          const out = state === 'out'
          const seed = seedOf(word.word)
          // 종이 공예 물건이 흰 받침 없이 무대에 바로 선다
          const pic = screenArt?.[word.word.toLowerCase()] ?? null
          return (
            <span key={word.word} className="pc-standee-slot pc-stand" style={{ ['--pc-stand-i' as string]: 5 + i }}>
              <CutButton
                ref={el => { if (el) standees.current.set(word.word, el); else standees.current.delete(word.word) }}
                kind={seed % 2 ? 'leaf' : 'pebble'} seed={seed} aspect={1} lift={state === 'solved' ? 3 : 2}
                fill={pic ? 'transparent' : out ? 'var(--pc-retry)' : 'var(--pc-paper)'} data-word-art={pic ? 'on' : undefined}
                className={`pc-standee${state === 'hint' ? ' pc-glint' : ''}`}
                data-choice-state={state} aria-label={word.ko} disabled={solved || out}
                onClick={event => pick(word.word, event.currentTarget)}>
                <span className="pc-standee-art" aria-hidden="true" style={{ ['--pc-mask' as string]: maskOf(seed) }}>{pic ? <img className="pc-word-art" data-game-layer={`word-${word.word.toLowerCase()}`} src={pic} alt="" draggable={false} decoding="async" /> : <KidsFigure word={word} size={118} />}</span>
                <svg className="pc-standee-base" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polygon points="12,0 88,0 100,40 0,40" fill="var(--pc-ground-deep)" /></svg>
              </CutButton>
            </span>
          )
        }) })()}
      </div>

      {/* 맞힌 낱말이 무대 위에 오린 글자로 선다 — 낱말 소리가 나는 동안 글자가 소리를 연기한다 */}
      {solved && <PaperCutWord word={answer} speaking={speaking} position={audioPosition} standDelay={LETTER_START_MS} standStep={LETTER_STEP_MS} className="pc-word-tiles" />}

      <p className="pc-sr" role="status">{status}</p>
      <div className="pc-choice-dock">{next}</div>
    </div>
  )
}

/** color 꼬리표 낱말이 물드는 색 */
const WORD_COLORS: Record<string, string> = { red: '#e0483a', blue: '#3a7be0', pink: '#f28bb8', yellow: '#ffd34e', green: '#3fae5a', orange: '#f28c28', brown: '#8a5a32', black: '#2a2340', white: '#ffffff' }

/** 화면 단위 그림 스위치 — choose 화면의 그림이 다 모였을 때만 새 그림, 아니면 임시 SVG 전부 */
/** 마침 화면이 쓰는 그림 이름(미리 받기) */
const COMPLETE_ART = [...SCENE_ART.complete, 'prop-bookblank']

export function PaperChoice(props: PaperChoiceProps) {
  useRegisterActiveScene('choose')
  return <ArtScene name="choose"><PaperChoiceScene {...props} /></ArtScene>
}
