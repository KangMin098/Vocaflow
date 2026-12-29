// apps/web/src/components/kids/papercut/PaperTodayBookSteps.tsx
// 오늘의 책 — 질문 · 다 읽음 · 책갈피 세 장면을 「펼치는 책 세상」 오린 종이로 그린다(PLAY_VISUAL_STYLE · PLAY_ART_DIRECTION_DESIGN §5.3·§5.6).
// 판정·기록·시간은 PlayTodayBook 이 그대로 갖는다 — 이 화면들은 받은 상태(picked·shown·speaking)로 모습만 바꾼다.
// 접근 이름·역할·문장은 옛 화면과 같다(걷기 검사·시험이 그 이름으로 찾는다): 「질문 듣기」 · 「그림 고르기」 · 「맞았어요!」 · 「이 그림이었어요.」 · 「닫기」.
'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { BookQuestion } from '@/lib/play-content/motto'
import { retellWriteFrame, type RetellStep, type TodayBook } from '@/lib/play-content/book-reads'
import { sfx } from '@/lib/play-content/sfx'
import { TodayChoiceArt } from '../TodayChoiceArt'
import { SceneOrderActivity } from '../activities/PickFrames'
import { MottoActivityView, SayRetell } from '../activities/MottoActivity'
import type { MottoActivity } from '../contracts'
import { CutButton, CutPaper } from './CutPaper'
import { seedOf } from './cut-shapes'
import { fold, wobble } from './PapercutRoot'
import { ClosedBook, CloudPuff, Flower, Footprint, Hill, HornBird, OpenBook, PaperMoon, PaperStar, PipFigure, Stamp, Stump, type PipState } from './art'
import './paper-today.css'
import './paper-today-retell.css'
import { reviewedBookImage } from '@/lib/play-content/reviewed-story-art'

/** 다 읽음 보상 장면 길이(ms) — 보상은 2.5초 안에 끝난다(모션 정본 §6). 도장이 닿는 때에 종이 소리 한 번. */
export const TODAY_REWARD_MS = 2200
export const TODAY_STAMP_MS = 1000

/** 누르면 흔들리고 종이 소리만 나는 장면 그림(화면 읽기에는 숨김). */
function Prop({ className, children, sound = 'paper-tick' }: { className: string; children: ReactNode; sound?: Parameters<typeof sfx>[0] }) {
  return <span className={`pt-prop pc-sized ${className}`} aria-hidden="true" onPointerDown={event => wobble(event.currentTarget, sound)}>{children}</span>
}

/** 하늘 · 겹친 언덕 · 땅 — 세 장면이 같은 바탕에 선다. */
function Backdrop({ night = false }: { night?: boolean }) {
  return (
    <>
      <div className="pc-layer pc-layer-far">
        <Prop className="pt-cloud pt-cloud-a pc-stand"><CloudPuff /></Prop>
        <Prop className="pt-cloud pt-cloud-b pc-stand"><CloudPuff variant={1} /></Prop>
        {night && <Prop className="pt-moon pc-stand" sound="paper-flap"><PaperMoon /></Prop>}
      </div>
      <div className="pc-layer pc-layer-mid">
        <Prop className="pt-hill pt-hill-a pc-stand"><Hill /></Prop>
        <Prop className="pt-hill pt-hill-b pc-stand"><Hill /></Prop>
      </div>
      <div className="pt-ground" aria-hidden="true">
        <CutPaper kind="strip" seed={31} fill="var(--pc-ground)" aspect={6} lift={1} straight className="pt-ground-paper" />
      </div>
    </>
  )
}

/** 맞은 그림에 붙는 오린 종이 체크 — 색이 아니라 모양(체크)으로 알린다. */
function CheckMark() {
  return (
    <span className="pt-mark" data-mark="correct" aria-hidden="true">
      <svg viewBox="0 0 60 60" focusable="false" aria-hidden="true" className="pt-mark-svg">
        <path d="M30 3 C45 2 58 14 57 30 C58 46 45 58 30 57 C14 58 2 46 3 30 C2 14 15 3 30 3 Z" fill="var(--pt-ok)" />
        <path d="M30 3 C45 2 58 14 57 30 C58 46 45 58 30 57 C14 58 2 46 3 30 C2 14 15 3 30 3 Z" fill="none" stroke="var(--pc-paper)" strokeWidth="3" />
        <path d="M16 31 L26 41 L45 20" fill="none" stroke="var(--pc-paper)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

/** 질문 순서 — 오린 잎 줄. 지난 잎은 채워지고, 지금 잎은 크고 테가 있고, 남은 잎은 속이 빈다(색만으로 나누지 않는다). */
function Leaves({ index, total }: { index: number; total: number }) {
  return (
    <div className="pt-leaves">
      <span className="pc-sr">{`${index + 1} / ${total}`}</span>
      <span className="pt-leaves-row" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => {
          const state = i < index ? 'done' : i === index ? 'current' : 'next'
          return (
            <svg key={i} className="pt-leaf" data-state={state} viewBox="0 0 40 56" focusable="false" aria-hidden="true">
              <path d="M20 2 C34 14 38 30 20 54 C2 30 6 14 20 2 Z" className="pt-leaf-blade" />
              <path d="M20 10 L20 48" className="pt-leaf-vein" />
            </svg>
          )
        })}
      </span>
    </div>
  )
}

export interface PaperTodayAskProps {
  displayImage?: (image: string) => string
  question: BookQuestion
  index: number
  total: number
  /** 아이가 고른 그림(고른 뒤에는 모두 잠긴다) */
  picked: string | null
  /** 서버가 알려 준 정답 그림(고른 뒤에만) */
  shown: string | null
  /** 질문 소리가 나는 중 — 나팔새가 노래한다 */
  speaking: boolean
  onReplay: () => void
  onChoose: (image: string) => void
}

/** 핍의 자세 — 맞으면 환호, 틀리면 갸웃(나무라지 않는다), 소리가 나면 귀 기울이기, 기다리면 그림판을 가리킨다. */
export function todayPipState({ picked, shown, speaking }: { picked: string | null; shown: string | null; speaking: boolean }): PipState {
  if (picked && shown) return picked === shown ? 'cheer' : 'look'
  if (picked) return 'look'
  if (speaking) return 'listen'
  return 'point'
}

export function PaperTodayAsk({ question, index, total, picked, shown, speaking, onReplay, onChoose, displayImage }: PaperTodayAskProps) {
  const cards = useRef(new Map<string, HTMLButtonElement>())
  const result = picked && shown ? (picked === shown ? 'right' : 'wrong') : picked ? 'waiting' : 'choosing'
  // 틀린 그림만 고개를 숙이듯 접힌다 — 정답을 알게 된 그 순간 한 번(맞은 그림은 절대 접지 않는다).
  useEffect(() => {
    if (result !== 'wrong' || !picked) return
    fold(cards.current.get(picked) ?? null)
    sfx('paper-swish')
  }, [result, picked])
  const pip = todayPipState({ picked, shown, speaking })
  const count = Math.min(4, Math.max(2, question.choices.length))
  return (
    <div className="pt-scene pt-ask" data-count={count} data-result={result} data-speaking={speaking || undefined}>
      <Backdrop />
      <div className="pt-ask-top">
        <Leaves index={index} total={total} />
        {question.prompt && <p className="pt-prompt pc-read" lang="en">{question.prompt}</p>}
      </div>

      {/* 핍 — 나팔새 옆에서 함께 듣고, 맞으면 뛰고 틀리면 갸웃한다(누르면 흔들리기만) */}
      <span className="pt-ask-pip pc-sized pc-stand" style={{ ['--pc-stand-i' as string]: 3 }} data-pip={pip} aria-hidden="true" onPointerDown={event => wobble(event.currentTarget, 'paper-flap')}>
        <PipFigure state={pip} />
      </span>
      <button type="button" className="pc-touch pc-sized pt-horn pc-stand" style={{ ['--pc-stand-i' as string]: 4 }} data-speaking={speaking} aria-label="질문 듣기"
        onClick={event => { wobble(event.currentTarget, 'paper-tick'); onReplay() }}>
        <HornBird singing={speaking} />
      </button>

      {/* 그림판 — 그루터기 다리 위에 걸친 나무 판, 그 위에 오린 그림 카드가 선다 */}
      <div className="pt-board" aria-hidden="true">
        <span className="pt-board-leg pt-board-leg-l pc-sized"><Stump /></span>
        <span className="pt-board-leg pt-board-leg-r pc-sized"><Stump /></span>
        <CutPaper kind="strip" seed={47} fill="var(--pt-wood)" aspect={8} lift={2} className="pt-board-plank" />
      </div>
      <div role="group" aria-label="그림 고르기" className="pt-cards">
        {question.choices.map((choice, i) => {
          const isPicked = picked === choice.image
          const correct = picked && shown ? choice.image === shown : undefined
          const seed = seedOf(choice.image)
          return (
            <span key={choice.image} className="pt-card-slot pc-stand" style={{ ['--pc-stand-i' as string]: 5 + i }}>
              <CutButton
                ref={el => { if (el) cards.current.set(choice.image, el); else cards.current.delete(choice.image) }}
                kind="pebble" seed={seed} aspect={1.4} lift={correct ? 3 : 2} fill="var(--pc-paper)"
                className="pt-card" aria-label={choice.imageAlt} disabled={!!picked}
                data-picked={isPicked} data-correct={correct}
                onClick={event => { wobble(event.currentTarget, 'paper-tick'); onChoose(choice.image) }}>
                <span className="pt-card-art" aria-hidden="true"><span className="pt-card-art-scale"><TodayChoiceArt image={displayImage?.(choice.image) ?? choice.image} /></span></span>
                {correct && <CheckMark />}
              </CutButton>
            </span>
          )
        })}
      </div>
      <p aria-live="polite" className="pc-sr break-keep">{picked && shown ? (picked === shown ? '맞았어요!' : '이 그림이었어요.') : ''}</p>
    </div>
  )
}

/** 닫기 — 땅 위 발자국(이어 가기). 네모 판·선 아이콘 없이 오린 종이 물건이다. */
function CloseFoot({ onClose, className }: { onClose: () => void; className: string }) {
  return (
    <button type="button" className={`pc-touch pc-sized pt-close ${className}`} aria-label="닫기" onClick={event => { wobble(event.currentTarget, 'paper-swish'); onClose() }}>
      <CutPaper kind="pebble" seed={83} fill="var(--pc-paper)" aspect={1} lift={2} className="pt-close-paper">
        <Footprint size={56} />
      </CutPaper>
    </button>
  )
}

export function PaperTodayDone({ onClose, more }: { onClose: () => void; more?: ReactNode }) {
  // 보상 — 펼친 책이 서고, 도장이 쿵(1.0초), 별 셋이 올라 박힌다(~2.2초). 소리는 도장 한 번.
  useEffect(() => {
    const t = window.setTimeout(() => sfx('paper-flap'), TODAY_STAMP_MS)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className="pt-scene pt-done" data-more={more ? 'on' : undefined}>
      <Backdrop />
      <p className="pc-sr break-keep" role="status">오늘의 책을 다 읽었어요!</p>
      <div className="pt-reward" aria-hidden="true">
        {[0, 1, 2].map(i => <Prop key={i} className={`pt-star pt-star-${i}`} sound="paper-flap"><PaperStar /></Prop>)}
        <span className="pt-reward-book pc-sized" data-papercut-book="open"><OpenBook /></span>
        <span className="pt-reward-stamp pc-sized"><Stamp /></span>
        <span className="pt-reward-pip pc-sized" onPointerDown={event => wobble(event.currentTarget, 'paper-flap')}><PipFigure state="cheer" /></span>
        {[0, 1].map(i => <Prop key={i} className={`pt-flower pt-flower-${i}`}><Flower variant={i === 0 ? 0 : 2} /></Prop>)}
      </div>
      <CloseFoot onClose={onClose} className="pt-done-close" />
      {more && <div className="pt-done-more">{more}</div>}
    </div>
  )
}

export function PaperTodayBookmark({ onClose }: { onClose: () => void }) {
  return (
    <div className="pt-scene pt-bookmark" role="status">
      <Backdrop night />
      <div className="pt-mark-book" aria-hidden="true">
        <span className="pt-mark-book-art pc-sized" data-papercut-book="closed"><ClosedBook /></span>
        {/* 책 위에서 내려와 꽂히는 오린 리본 책갈피 */}
        <svg className="pt-ribbon" viewBox="0 0 40 120" focusable="false" aria-hidden="true">
          <path d="M6 0 L34 0 L34 116 L20 100 L6 116 Z" fill="var(--pc-accent)" />
          <path d="M6 0 L34 0 L34 6 L6 6 Z" fill="var(--pc-edge-dark)" />
          <path d="M11 10 L11 104" stroke="var(--pc-edge-light)" strokeWidth="2" fill="none" />
        </svg>
      </div>
      <span className="pt-mark-pip pc-sized pc-stand" style={{ ['--pc-stand-i' as string]: 3 }} aria-hidden="true" onPointerDown={event => wobble(event.currentTarget, 'paper-flap')}>
        <PipFigure state="idle" pose="sleepy" />
      </span>
      <div className="pt-mark-text">
        <CutPaper kind="tag" seed={59} fill="var(--pc-paper)" aspect={4.2} lift={2} straight className="pt-mark-tag">
          <span lang="en" aria-hidden="true" className="pt-mark-words">Bookmark in. See you tomorrow!</span>
        </CutPaper>
        <span className="pc-sr break-keep">책갈피를 꽂았어요. 내일 이 쪽에서 이어 읽어요.</span>
      </div>
      <CloseFoot onClose={onClose} className="pt-mark-close" />
    </div>
  )
}

/* ── 보완 10.3 다시 말하기(차례 놓기 → 다시 말하기 → 다시 쓰기) ───────────────────────── */

/** 걸음 → 분석 활동(기존 닫힌 열거 · 새 이벤트 이름 없음). */
export const RETELL_ACTIVITY: Record<RetellStep, 'scene-order' | 'say-frame' | 'write-frame'> = { order: 'scene-order', say: 'say-frame', write: 'write-frame' }
/** 걸음마다 무대 위 한 줄(영어만). */
const RETELL_LINE: Record<RetellStep, string> = { order: 'Put the pictures in order.', say: 'Tell the story.', write: 'Make a sentence.' }

export interface PaperTodayRetellProps {
  book: Pick<TodayBook, 'id' | 'pages' | 'retell' | 'patterns' | 'allowedSentences'>
  /** retellStepsFor 가 고른 걸음(빈 목록이면 부르는 쪽이 이 장면을 열지 않는다). */
  steps: readonly RetellStep[]
  play: (src: string) => void
  stopAudio?: () => void
  /** 종이 무대(papercut)면 하늘·언덕 바탕을 깐다. 옛 화면은 바탕 없이 같은 흐름. */
  paper?: boolean
  /** 「First…」「Then…」 첫머리 녹음 — 없으면 단추를 숨긴다(합성하지 않는다). */
  frameAudio?: { first?: string | null; then?: string | null }
  /** 분석(숫자·닫힌 열거만) — start 걸음 열림 · advance 걸음 건너뜀 · complete 걸음 마침. */
  onTrack?: (action: 'start' | 'advance' | 'complete', step: RetellStep) => void
  /** 끝 — 해낸 걸음 수와 건너뜀 여부만. 말한 글·조각 문장·점수는 넘기지 않는다. 한 번만 부른다. */
  onFinish: (result: { steps: number; skipped: boolean }) => void
}

/**
 * 다시 말하기 장면. 입구 「Tell the story」 → 걸음 차례로 → 끝. 건너뛰기는 늘 보인다(입구 · 걸음마다).
 * 기록·보상·서버 요청 없음: 활동의 응답(onComplete)은 버리고 걸음 수만 센다. 세계는 아이가 한 말의 내용에 반응하지 않는다.
 */
export function PaperTodayRetell({ book, steps, play, stopAudio, paper = false, frameAudio, onTrack, onFinish }: PaperTodayRetellProps) {
  const [at, setAt] = useState<number | null>(null)
  const done = useRef(0), finished = useRef(false)
  const step = at === null ? null : steps[at] ?? null
  // 장면 그림의 낭독 = 같은 그림을 쓰는 책 쪽 소리(없으면 소리 없이 놓는다 — 빈 주소는 틀지 않는다).
  const playSafe = (src: string) => { if (src) play(src) }
  function finish(skipped: boolean) {
    if (finished.current) return
    finished.current = true
    stopAudio?.()
    onFinish({ steps: done.current, skipped })
  }
  function open(index: number) {
    if (index >= steps.length) { finish(false); return }
    setAt(index)
    onTrack?.('start', steps[index])
  }
  function complete() {
    if (step === null || at === null) return
    done.current += 1
    onTrack?.('complete', step)
    open(at + 1)
  }
  function skip() {
    if (step !== null && at !== null) onTrack?.('advance', step)
    finish(true)
  }
  const scenes = book.retell ?? []
  const pageAudio = (image: string) => book.pages.find(page => page.image === image)?.audio ?? ''
  const write = step === 'write' ? retellWriteFrame(book) : null
  const skipButton = <button type="button" className="pc-touch pt-retell-skip" aria-label="Skip" onClick={skip}><span lang="en" aria-hidden="true">Skip</span></button>
  let body: ReactNode
  if (step === 'order') {
    body = <SceneOrderActivity key={`order-${book.id}`} play={playSafe} onComplete={complete}
      activity={{ id: `retell-order-${book.id}`, kind: 'scene-order', instruction: 'Put the pictures in story order.', instructionAudio: '', scenes: scenes.map(scene => ({ image: reviewedBookImage(book.pages, scene.image), imageAlt: scene.imageAlt, audio: pageAudio(scene.image) })), shown: [2, 0, 1] }} />
  } else if (step === 'say') {
    body = <SayRetell key={`say-${book.id}`} play={playSafe} stopAudio={stopAudio} onComplete={complete} frameAudio={frameAudio} onSkip={skip}
      activity={{ id: `retell-say-${book.id}`, kind: 'say-frame', instruction: 'Tell the story.', instructionAudio: '', frame: '___', choices: [], retell: scenes.map(scene => ({ image: reviewedBookImage(book.pages, scene.image), imageAlt: scene.imageAlt, keywords: [...scene.keywords] })) }} />
  } else if (step === 'write' && write) {
    const activity: MottoActivity = { id: `retell-write-${book.id}`, kind: 'write-frame', instruction: 'Make a sentence.', instructionAudio: '', frame: write.frame, pieces: write.pieces, shown: write.shown, allowed: write.allowed }
    body = <MottoActivityView key={`write-${book.id}`} activity={activity} play={playSafe} stopAudio={stopAudio} onComplete={complete} />
  }
  return (
    <div className={paper ? 'pt-scene pt-retell' : 'pt-retell pt-retell-classic'} data-retell-step={step ?? 'entry'} role="region" aria-label="Tell the story">
      {paper && <Backdrop />}
      {at === null ? (
        <div className="pt-retell-entry">
          <span className="pt-retell-pictures" aria-hidden="true">{scenes.map(scene => <img key={scene.image} src={reviewedBookImage(book.pages, scene.image)} alt="" draggable={false} />)}</span>
          <button type="button" className="pc-touch pt-retell-go" aria-label="Tell the story" onClick={() => open(0)}>
            <span lang="en" aria-hidden="true">Tell the story</span>
          </button>
          {skipButton}
        </div>
      ) : (
        <div className="pt-retell-board">
          <div className="pt-retell-top">
            <Leaves index={at} total={steps.length} />
            {step && <p className="pt-retell-line pc-read" lang="en">{RETELL_LINE[step]}</p>}
          </div>
          {body}
          {step !== 'say' && skipButton}
        </div>
      )}
    </div>
  )
}

/** C1: 다시 말하기를 거친 날의 끝 — 별·도장 없이 닫는다(다시 말하기의 보상처럼 보이지 않게). 「한 권 더」 자리는 그대로. */
export function PaperTodayRetellDone({ onClose, more }: { onClose: () => void; more?: ReactNode }) {
  return (
    <div className="pt-scene pt-done pt-done-quiet" data-more={more ? 'on' : undefined} data-reward="none">
      <Backdrop />
      <p className="pc-sr break-keep" role="status">The end.</p>
      <div className="pt-quiet" aria-hidden="true">
        <span className="pt-quiet-book pc-sized" data-papercut-book="closed"><ClosedBook /></span>
        <span className="pt-quiet-pip pc-sized" onPointerDown={event => wobble(event.currentTarget, 'paper-flap')}><PipFigure state="idle" /></span>
      </div>
      <CloseFoot onClose={onClose} className="pt-done-close" />
      {more && <div className="pt-done-more">{more}</div>}
    </div>
  )
}
