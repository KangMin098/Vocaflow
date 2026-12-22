// apps/web/src/components/kids/papercut/PaperComplete.tsx
// 하루 마침 — 「보상의 순간」(PLAY_ART_DIRECTION_DESIGN §5.6·지시 C.4). 땅 위에 선 큰 책이 덮이고 표지에 오늘의 도장이 찍히며, 별 셋이 하늘로 둥글게 올라간다.
// 보이는 숫자 없음 — 만난 낱말 수는 화면 읽기 라벨에만, 눈에는 책 둘레의 오린 글자 낱말이 보인다. 보이는 한글·선 아이콘 없음 — 단추는 땅 위에 선 물건이다.
// 오늘 만난 낱말(코스 자료에서 최대 4개)은 책 둘레에 선 오린 글자(PaperCutWord) — 글자를 누르면 흔들리며 제 음을 낸다.
// 끝낸 것이 없을 때(PaperCompleteEmpty): 언덕 위에 덮인 오늘의 책이 반짝이고, 핍이 그 책을 가리키며, 집으로 돌아갈 수 있다.
'use client'
import Link from 'next/link'
import type { PaperCompleteProps } from './contracts'
import { activityWords } from '../contracts'
import { CutPaper } from './CutPaper'
import { useFirstTimes, wobble } from './PapercutRoot'
import { press } from './PaperChoice'
import { PaperCutWord } from './PaperCutWord'
import './paper-reward.css'
import { useEffect, useRef, useState } from 'react'
import { Bush, ClosedBook, CloudPuff, Flower, Hill, OpenBook, PaperStar, PipFigure, PipHouse, Stamp } from './art'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import { TimelinePlayer } from './motion/core'
import { REWARD_COMPLETE } from './motion/timelines'
import { ArtScene, artSceneAttrs, useGameArtOn, useLayer } from './game-art/context'
import './paper-activity.css'

type Sound = Parameters<typeof sfx>[0]
const react = (sound: Sound = 'paper-tick') => (event: React.PointerEvent<HTMLElement>) => wobble(event.currentTarget, sound)

/** 물건 아래 꼬리표 글(처음 세 번만) — 눌러도 흔들린다. */
function Tag({ show, children }: { show: boolean; children: string }) {
  if (!show) return null
  return <CutPaper kind="tag" seed={children.length * 7} fill="var(--pc-paper)" aspect={2.4} lift={1} className="pc-complete-tag" aria-hidden="true" onPointerDown={react()}><span className="pc-label" lang="en">{children}</span></CutPaper>
}

/** 누르면 흔들리기만 하는 장면 그림 */
function Prop({ className, sound, children }: { className: string; sound?: Sound; children: React.ReactNode }) {
  return <span className={`pc-prop pc-sized ${className}`} aria-hidden="true" onPointerDown={react(sound)}>{children}</span>
}

/** 게임 그림 뒷배경 — 홈과 같은 섬 1 새벽 하늘·풀밭 그림(있을 때만). 있으면 언덕·덤불·땅 SVG 를 대신한다. */
function useBackdrop() {
  const far = useLayer('home1-far')
  const mid = useLayer('home1-mid')
  const node = (far || mid) && (
    <>
      {far && <img className="pc-game-far" src={far.src} width={far.w} height={far.h} alt="" aria-hidden="true" draggable={false} data-game-layer={far.key} onPointerDown={event => press(event.currentTarget)} />}
      {mid && <img className="pc-game-mid" src={mid.src} width={mid.w} height={mid.h} alt="" aria-hidden="true" draggable={false} data-game-layer={mid.key} onPointerDown={event => press(event.currentTarget)} />}
    </>
  )
  return { node, ground: !!mid }
}

/** 오늘 만난 낱말 — 코스 순서대로, 겹침 없이, 최대 4개 */
export const MET_WORDS_MAX = 4
export function metWordsOf(course: PaperCompleteProps['course']): string[] {
  const seen: string[] = []
  for (const activity of course.activities) {
    for (const word of activityWords(activity)) {
      const text = word.word.trim()
      if (text && /^[a-z' -]+$/i.test(text) && !seen.includes(text)) seen.push(text)
      if (seen.length >= MET_WORDS_MAX) return seen
    }
  }
  return seen
}

/**
 * 보상 소리 — 시간표(REWARD_COMPLETE)의 소리 큐를 CSS 움직임과 같은 시계(장면이 붙은 순간 = 애니메이션 시작)로 낸다.
 * 바깥 시계는 requestAnimationFrame 의 시각 — 큐마다 어긋남은 한 프레임(≈17ms) 이하. 누르면 남은 소리는 내지 않는다(건너뛰기).
 * 잰 값은 window.__pcRewardCues 에 남긴다(측정 스크립트가 소리·움직임 어긋남을 읽는다).
 */
type RewardCueLog = { id: string; at: number; firedMs: number }
declare global { interface Window { __pcRewardCues?: RewardCueLog[] } }
function useRewardSounds() {
  const ref = useRef<TimelinePlayer | null>(null)
  useEffect(() => {
    const t0 = performance.now()
    let last = t0
    let raf = 0
    const log: RewardCueLog[] = []
    window.__pcRewardCues = log
    const player = new TimelinePlayer(REWARD_COMPLETE, event => {
      if (event.type !== 'cue' || !event.cue.sound) return
      log.push({ id: event.cue.id, at: event.cue.at, firedMs: performance.now() - t0 })
      sfx(event.cue.sound as SfxName)
    })
    ref.current = player
    const step = (now: number) => {
      player.advance((now - last) / 1000)
      last = now
      if (!player.finished) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(raf); ref.current = null }
  }, [])
  return ref
}

function PaperCompleteScene({ course, wordsToday, wordsNew, bookCover, onHello, onBook, todayBook, praise, homeHref }: PaperCompleteProps) {
  const artOn = useGameArtOn()
  const labels = useFirstTimes('complete')
  const fresh = wordsNew !== null && wordsNew > 0 ? wordsNew : null
  const met = metWordsOf(course)
  const backdrop = useBackdrop()
  const blank = useLayer('prop-bookblank')
  // 보상 장면(2.5초) — 그 안에 누르면 0.2초 안에 끝 상태로(건너뛰기). 끝나면 표식을 지운다.
  const [reward, setReward] = useState<'play' | 'skip' | undefined>('play')
  useEffect(() => { const t = window.setTimeout(() => setReward(r => (r === 'play' ? undefined : r)), 2500); return () => window.clearTimeout(t) }, [])
  const player = useRewardSounds()
  return (
    <main className="pc-complete" {...artSceneAttrs('complete', artOn)} data-reward={reward} onPointerDownCapture={event => { if (event.currentTarget.dataset.reward === 'play') { event.currentTarget.dataset.reward = 'skip'; finishReward(event.currentTarget) } setReward(r => (r === 'play' ? 'skip' : r)); player.current?.skip() }} aria-label={`오늘 코스를 마쳤어요. 오늘 만난 낱말 ${wordsToday}개${fresh !== null ? `, 처음 만난 낱말 ${fresh}개` : ''}`} data-course={course.id}>
      <h1 className="pc-sr">핍과 한 바퀴!</h1>
      {backdrop.node}
      <div className="pc-layer pc-layer-far">
        <Prop className="pc-complete-cloud pc-complete-cloud-a"><CloudPuff /></Prop>
        <Prop className="pc-complete-cloud pc-complete-cloud-b"><CloudPuff /></Prop>
        {[0, 1, 2].map(i => <Prop key={i} className={`pc-complete-star pc-complete-star-${i}`} sound="paper-flap"><PaperStar /></Prop>)}
      </div>
      <div className="pc-layer pc-layer-mid">
        {!backdrop.ground && <Prop className="pc-complete-hill pc-complete-hill-a"><Hill /></Prop>}
        {!backdrop.ground && <Prop className="pc-complete-hill pc-complete-hill-b"><Hill /></Prop>}
        {!backdrop.ground && <Prop className="pc-complete-bush"><Bush /></Prop>}
      </div>
      {!backdrop.ground && <div className="pc-choice-ground pc-complete-ground" aria-hidden="true" onPointerDown={event => press(event.currentTarget)}><CutPaper kind="strip" seed={23} fill="var(--pc-ground)" aspect={6} lift={1} straight className="pc-choice-ground-paper" /></div>}
      {[0, 1, 2, 3].map(i => <Prop key={i} className={`pc-complete-flower pc-complete-flower-${i}`}><Flower /></Prop>)}

      {/* 땅 위에 선 큰 책 — 펼친 책이 덮이고 표지에 도장. 책은 네모가 허락된 유일한 물건이다. */}
      <div className="pc-complete-book" data-papercut-book="closing" aria-hidden="true" onPointerDown={react('paper-flap')}>
        <span className="pc-complete-book-open pc-sized"><OpenBook /></span>
        <span className="pc-complete-book-closed">
          {blank
            // 게임 그림: 홈 「오늘의 책」과 같은 두꺼운 종이 책(책등·책장 두께·풀밭 받침)에 표지를 붙인다(r4 §4 — 받침 없이 뜬 평면 카드였다)
            ? <span className="ph-tbook-art pc-complete-blank" data-papercut-book="cover">
                <img className="ph-tbook-blank" src={blank.src} alt="" aria-hidden="true" data-game-layer={blank.key} draggable={false} />
                <span className="ph-tbook-art-front">{bookCover ? <span className="pc-complete-cover pc-complete-cover-on" style={{ backgroundImage: `url(${bookCover})` }} /> : <span className="pc-sized pc-complete-cover-art"><ClosedBook /></span>}</span>
              </span>
            : bookCover ? <span className="pc-complete-cover" data-papercut-book="cover" style={{ backgroundImage: `url(${bookCover})` }} /> : <span className="pc-sized pc-complete-cover-art"><ClosedBook /></span>}
          <span className="pc-complete-stamp pc-sized"><Stamp /></span>
        </span>
      </div>

      {/* 오늘 만난 낱말 — 앞 땅에 받침을 대고 선 오린 글자(정본 §4.4) · 누르면 글자가 연기한다 */}
      <div className="pc-complete-met" lang="en" aria-hidden="true">
        {/* 오린 글자는 도장과 함께 일어서 보상 2.5초 안에 다 선다(정본 §6 보상 길이) */}
        {met.map((word, i) => <PaperCutWord key={word} word={word} base standDelay={1300 + i * 120} standStep={30} className={`pc-complete-met-word pc-complete-met-${i}`} />)}
      </div>

      <nav className="pc-complete-actions" aria-label="다음에 할 것">
        <span className="pc-complete-action pc-complete-action-pip">
          <button type="button" className="pc-touch pc-sized pc-complete-pip" aria-label="핍 인사 다시 듣기" onPointerDown={react('paper-flap')} onClick={() => onHello()}>
            <PipFigure state="cheer" />
          </button>
        </span>
        {onBook && (
          <span className="pc-complete-action pc-complete-action-read">
            <button type="button" className="pc-touch pc-sized pc-complete-reread" aria-label="그림책 다시 읽기" onPointerDown={react('paper-swish')} onClick={() => onBook()}>
              <OpenBook />
            </button>
            <Tag show={labels}>Read</Tag>
          </span>
        )}
        {(todayBook || praise) && (
          <span className="pc-complete-action pc-complete-action-slots">
            {todayBook && <span className="pc-complete-slot">{todayBook}</span>}
            {praise && <span className="pc-complete-slot">{praise}</span>}
          </span>
        )}
        <span className="pc-complete-action pc-complete-action-home">
          <Link href={homeHref} className="pc-touch pc-sized pc-complete-home" aria-label="핍의 섬으로 돌아가기" onPointerDown={react('paper-swish')}>
            <PipHouse />
          </Link>
          <Tag show={labels}>Home</Tag>
        </span>
      </nav>
    </main>
  )
}

/** 끝낸 것이 없는 하루 마침 — 언덕 위 덮인 오늘의 책(반짝) · 그 책을 가리키는 핍 · 집. 보이는 글·숫자 없음, 누를 것 9개 이하. */
/** 누르면 같은 프레임에 보상 움직임을 끝 상태로(0.2초 안 — 모션 정본 §6). CSS 길이 바꾸기만으로는 다음 스타일 계산까지 기다린다. */
const REWARD_PARTS = '.pc-complete-book-open, .pc-complete-book-closed, .pc-complete-stamp, .pc-complete-star'
function finishReward(root: HTMLElement) {
  for (const a of root.getAnimations({ subtree: true })) {
    const t = (a.effect as KeyframeEffect | null)?.target as Element | null
    if (t?.matches(REWARD_PARTS) && a.effect?.getComputedTiming().iterations !== Infinity) a.finish()
  }
}

export function PaperCompleteEmpty({ homeHref }: { homeHref: string }) {
  const backdrop = useBackdrop()
  return (
    <main className="pc-complete pc-complete-empty" aria-label="오늘의 책이 기다려요">
      <h1 className="pc-sr">오늘의 책이 기다려요</h1>
      {backdrop.node}
      <div className="pc-layer pc-layer-far">
        <Prop className="pc-complete-cloud pc-complete-cloud-a"><CloudPuff /></Prop>
        <Prop className="pc-complete-cloud pc-complete-cloud-b"><CloudPuff /></Prop>
      </div>
      <div className="pc-layer pc-layer-mid">
        {!backdrop.ground && <Prop className="pc-complete-hill pc-complete-hill-a"><Hill /></Prop>}
        {!backdrop.ground && <Prop className="pc-complete-hill pc-complete-hill-b"><Hill /></Prop>}
      </div>
      {!backdrop.ground && <div className="pc-choice-ground pc-complete-ground" aria-hidden="true" onPointerDown={event => press(event.currentTarget)}><CutPaper kind="strip" seed={23} fill="var(--pc-ground)" aspect={6} lift={1} straight className="pc-choice-ground-paper" /></div>}
      {[0, 1].map(i => <Prop key={i} className={`pc-complete-flower pc-complete-flower-${i}`}><Flower /></Prop>)}
      {/* 작은 언덕 위 덮인 오늘의 책 — 반짝인다 */}
      <div className="pc-empty-mound" aria-hidden="true" onPointerDown={event => press(event.currentTarget)}>
        <CutPaper kind="pebble" seed={61} fill="var(--pc-ground)" aspect={3} lift={2} className="pc-empty-mound-paper" />
      </div>
      <div className="pc-empty-book pc-sized pc-glint pc-stand" data-papercut-book="closed" style={{ ['--pc-stand-i' as string]: 1 }} aria-hidden="true" onPointerDown={react('paper-flap')}>
        <ClosedBook />
      </div>
      <span className="pc-empty-pip pc-sized pc-stand" style={{ ['--pc-stand-i' as string]: 2 }} aria-hidden="true" onPointerDown={react('paper-flap')}>
        <PipFigure state="point" />
      </span>
      <nav className="pc-complete-actions" aria-label="다음에 할 것">
        <span className="pc-complete-action pc-complete-action-home">
          <Link href={homeHref} className="pc-touch pc-sized pc-complete-home" aria-label="핍의 섬으로 돌아가기" onPointerDown={react('paper-swish')}>
            <PipHouse />
          </Link>
        </span>
      </nav>
    </main>
  )
}

/** 화면 단위 그림 스위치 — complete 화면의 그림이 다 모였을 때만 새 그림, 아니면 임시 SVG 전부 */
export function PaperComplete(props: PaperCompleteProps) {
  return <ArtScene name="complete"><PaperCompleteScene {...props} /></ArtScene>
}
