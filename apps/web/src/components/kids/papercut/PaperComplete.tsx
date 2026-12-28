// apps/web/src/components/kids/papercut/PaperComplete.tsx
// 하루 마침 — 「보상의 순간」(PLAY_ART_DIRECTION_DESIGN §5.6·지시 C.4). 땅 위에 선 큰 책이 덮이고 표지에 오늘의 도장이 찍히며, 별 셋이 하늘로 둥글게 올라간다.
// 보이는 숫자 없음 — 만난 낱말 수는 화면 읽기 라벨에만, 눈에는 책 둘레의 오린 글자 낱말이 보인다. 보이는 한글·선 아이콘 없음 — 단추는 땅 위에 선 물건이다.
// 오늘 만난 낱말(코스 자료에서 최대 4개)은 책 둘레에 선 오린 글자(PaperCutWord) — 글자를 누르면 흔들리며 제 음을 낸다.
// 끝낸 것이 없을 때(PaperCompleteEmpty): 언덕 위에 덮인 오늘의 책이 반짝이고, 핍이 그 책을 가리키며, 집으로 돌아갈 수 있다.
// 16차 표 3: 오늘 자란 것(옛 TodayGrowthStrip)은 오른쪽 위 오린 꼬리표 줄 — 기능마다 그 활동의 물건 + 영어 한 낱말 + 한 번에 종이 점 하나(숫자 없음).
//            오늘 만난 낱말(옛 TodayMetWords)은 처음 만난 낱말을 앞에, 처음 만난 낱말에는 오린 별을 붙인다(색만이 아니라 모양으로).
// 16차 표 5: 가운데 책 표지는 그림을 못 읽으면 다음 실제 표지(오늘의 책 · 그림 산책 · 코스 책 다른 쪽)로 넘어가고, 다 없을 때만 덮인 책 그림.
'use client'
import Link from 'next/link'
import { reviewedStoryImage } from '@/lib/play-content/reviewed-story-art'
import { reviewedPhonicsWordPicture } from '@/lib/play-content/reviewed-phonics-pictures'
import type { PaperCompleteProps } from './contracts'
import { activityWords } from '../contracts'
import { CutPaper } from './CutPaper'
import { useFirstTimes, wobble } from './PapercutRoot'
import { press } from './PaperChoice'
import { PaperCutWord } from './PaperCutWord'
import './paper-reward.css'
import { useEffect, useRef, useState } from 'react'
import { useHeroName } from './motion/cast/hero-name'
import { Bush, ClosedBook, CloudPuff, Crayon, Flower, HornBird, Hill, Megaphone, OpenBook, PaperStar, PipFigure, PipHouse, Stamp } from './art'
import type { ArtProps } from './art'
import { courseGrowth, SKILLS, type Skill } from '@/lib/play-content/growth'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import { TimelinePlayer } from './motion/core'
import { REWARD_COMPLETE } from './motion/timelines'
import { ArtScene, artSceneAttrs, useGameArtOn, useLayer } from './game-art/context'
import { wordArt } from './game-art/word-art'
import { WORD_ART } from './game-art/word-art.generated'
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

/** 오늘 만난 낱말 — 코스 순서대로, 겹침 없이, 최대 4개. metBefore 가 있으면 처음 만난 낱말을 앞에(코스 순서는 그 안에서 유지). */
export const MET_WORDS_MAX = 4
export function metWordsOf(course: PaperCompleteProps['course'], metBefore?: readonly string[]): string[] {
  const seen: string[] = []
  for (const activity of course.activities) {
    for (const word of activityWords(activity)) {
      const text = word.word.trim()
      if (text && /^[a-z' -]+$/i.test(text) && !seen.includes(text)) seen.push(text)
    }
  }
  if (!metBefore) return seen.slice(0, MET_WORDS_MAX)
  const before = new Set(metBefore.map(word => word.toLowerCase()))
  const fresh = seen.filter(word => !before.has(word.toLowerCase()))
  return [...fresh, ...seen.filter(word => before.has(word.toLowerCase()))].slice(0, MET_WORDS_MAX)
}

/** 기능마다 그 활동의 물건(활동 시작 화면과 같은 물건) · 영어 한 낱말 · 화면 읽기 이름 */
const GROWTH_VIEW: Record<Skill, { Art: (props: ArtProps) => JSX.Element; en: string; ko: string }> = {
  listen: { Art: HornBird, en: 'Listen', ko: '듣기' },
  speak: { Art: Megaphone, en: 'Speak', ko: '말하기' },
  read: { Art: OpenBook, en: 'Read', ko: '읽기' },
  write: { Art: Crayon, en: 'Write', ko: '쓰기' },
}
/** 보이는 종이 점의 상한 — 더 많이 해도 점은 이만큼(수는 화면 읽기 이름에) */
export const GROWTH_DOTS_MAX = 4

/** 오늘 자란 것 — 오늘 코스에서 해 본 기능만, 숫자 없이 종이 점으로. 옛 TodayGrowthStrip 과 같은 셈(courseGrowth). */
export function PaperTodayGrowth({ kinds }: { kinds: readonly string[] }) {
  const counts = courseGrowth(kinds)
  const grown = SKILLS.filter(skill => counts[skill] > 0)
  if (!grown.length) return null
  return (
    <section className="pc-growth" aria-label="오늘 자란 것">
      <ul className="pc-growth-list">
        {grown.map((skill, i) => {
          const { Art, en, ko } = GROWTH_VIEW[skill]
          return (
            <li key={skill} className="pc-growth-item" data-skill={skill} aria-label={`${ko} ${counts[skill]}번`}>
              <CutPaper kind="tag" seed={17 + i * 11} fill="var(--pc-paper)" aspect={2.6} lift={2} className="pc-growth-tag" aria-hidden="true" onPointerDown={react()}>
                <span className="pc-growth-row">
                  <span className="pc-growth-art pc-sized"><Art /></span>
                  <span className="pc-growth-en" lang="en">{en}</span>
                  <span className="pc-growth-dots">{Array.from({ length: Math.min(counts[skill], GROWTH_DOTS_MAX) }, (_, dot) => <span key={dot} className="pc-growth-dot" />)}</span>
                </span>
              </CutPaper>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * 책 쪽들에서 표지 후보를 뽑는다. 낱말 그림을 무대 위에 올리는 쪽(wordArt — 섬 2 책)의 그림은 빈 무대 배경이라 표지가 되지 않는다(27차 /dev/play-day 빈 표지).
 * 그런 쪽은 그 쪽 낱말의 종이 그림(WORD_ART)을 후보로 쓰고, 없으면 건너뛴다 — 다 없으면 덮인 책 그림이 선다.
 */
type CoverWord = { word: string; ko?: string; picture?: { src: string; x: number; y: number; columns: number; rows: number } }
export function bookPageCovers(pages: readonly { image: string; line?: { text: string }; wordArt?: boolean; words?: readonly CoverWord[] }[], flat: (src: string) => string, table: Readonly<Record<string, string>> = WORD_ART): string[] {
  return pages.flatMap((page, index) => page.wordArt ? (page.words ?? []).flatMap(w => { const picture = reviewedPhonicsWordPicture(w).picture; const src = wordArt(w.word, true, table) ?? (picture ? picture.columns === 1 && picture.rows === 1 ? flat(picture.src) : spriteCell(picture, flat) : null); return src ? [src] : [] }) : page.image ? [flat(reviewedStoryImage(page.image, index, page.line?.text ?? ''))] : [])
}

/** 낱말 그림판(가로세로 칸)의 한 칸을 표지 후보 주소로 — 주소 뒤 #cell=x,y,가로칸,세로칸(그림 파일 받기에는 영향이 없다) */
export function spriteCell(picture: NonNullable<CoverWord['picture']>, flat: (src: string) => string = s => s): string {
  return `${flat(picture.src)}#cell=${picture.x},${picture.y},${picture.columns},${picture.rows}`
}
export function parseCell(src: string): { url: string; x: number; y: number; columns: number; rows: number } | null {
  const m = /^(.*)#cell=(\d+),(\d+),(\d+),(\d+)$/.exec(src)
  if (!m) return null
  const [x, y, columns, rows] = m.slice(2).map(Number)
  return columns > 1 && rows > 1 && x < columns && y < rows ? { url: m[1], x, y, columns, rows } : null
}

/** 장면 쪽(낱말 그림 무대가 아닌 쪽)의 그림만 — 홈 표지는 이것을 낱말 그림보다 먼저 본다(게시판 §84 표지 규칙: 첫 장면 쪽 → 낱말 그림 → 덮인 책) */
export function bookSceneCovers(pages: Parameters<typeof bookPageCovers>[0], flat: (src: string) => string): string[] {
  return pages.flatMap((page, index) => !page.wordArt && page.image ? [flat(reviewedStoryImage(page.image, index, page.line?.text ?? ''))] : [])
}
/** 홈 「오늘의 책」 표지 하나 — 통째 그림을 먼저, 없으면 그림판 한 칸(섬 6 처럼 모든 쪽이 낱말 그림판이면 백지였다 · 게시판 §82). 없으면 null */
export const homeBookCover = (covers: readonly string[]): string | null => covers.find(src => !parseCell(src)) ?? covers.find(src => !!parseCell(src)) ?? null
/** 그림판 한 칸을 칸 크기 그대로 보이는 배경 자르기(표지 · 홈 책이 같이 쓴다) */
export const cellStyle = (cell: NonNullable<ReturnType<typeof parseCell>>) => ({ width: '82%', aspectRatio: '1', backgroundImage: `url(${cell.url})`, backgroundSize: `${cell.columns * 100}% ${cell.rows * 100}%`, backgroundPosition: `${cell.x / (cell.columns - 1) * 100}% ${cell.y / (cell.rows - 1) * 100}%` })

/** 가운데 책 표지 — 후보를 차례로 읽어 보고, 그림을 못 읽으면 다음 후보로. 다 없으면 null(덮인 책 그림). */
export function coverCandidates(bookCover: string | null, fallbacks: readonly string[] = []): string[] {
  const all = [bookCover, ...fallbacks].filter((src): src is string => !!src && src.trim() !== '')
  return all.filter((src, i) => all.indexOf(src) === i)
}
function useCover(list: readonly string[]): { src: string | null; fail: () => void } {
  const key = list.join('|')
  const [failed, setFailed] = useState<{ key: string; n: number }>({ key, n: 0 })
  const n = failed.key === key ? failed.n : 0
  return { src: list[n] ?? null, fail: () => setFailed({ key, n: n + 1 }) }
}

function Cover({ src, onFail, on }: { src: string; onFail: () => void; on?: boolean }) {
  // 표지는 <img> 로 그린다 — 배경 그림은 못 읽어도 알 길이 없어 빈 종이로 남았다(16차 표 5)
  // eslint-disable-next-line @next/next/no-img-element
  const cell = parseCell(src)
  // 그림판 한 칸(섬 2 낱말 그림): 종이 바탕 가운데 정사각 칸으로 오려 보인다. 못 읽었는지는 숨긴 <img> 로 안다.
  if (cell) return <span className={`pc-complete-cover${on ? ' pc-complete-cover-on' : ''}`} data-papercut-book="cover" data-cover-cell="" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fbf4e4' }}>
    <span aria-hidden="true" style={cellStyle(cell)} />
    <img src={cell.url} alt="" hidden style={{ display: 'none' }} onError={onFail} />
  </span>
  return <span className={`pc-complete-cover${on ? ' pc-complete-cover-on' : ''}`} data-papercut-book="cover"><img className="pc-complete-cover-img" src={src} alt="" draggable={false} onError={onFail} /></span>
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

function PaperCompleteScene({ course, wordsToday, wordsNew, bookCover, coverFallbacks, metBefore, onHello, onBook, todayBook, praise, homeHref }: PaperCompleteProps) {
  const heroName = useHeroName()
  const artOn = useGameArtOn()
  const labels = useFirstTimes('complete')
  const fresh = wordsNew !== null && wordsNew > 0 ? wordsNew : null
  const met = metWordsOf(course, metBefore)
  const before = metBefore ? new Set(metBefore.map(word => word.toLowerCase())) : null
  const isNew = (word: string) => !!before && !before.has(word.toLowerCase())
  const cover = useCover(coverCandidates(bookCover, coverFallbacks))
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
                <span className="ph-tbook-art-front">{cover.src ? <Cover key={cover.src} src={cover.src} onFail={cover.fail} on /> : <span className="pc-sized pc-complete-cover-art"><ClosedBook /></span>}</span>
              </span>
            : cover.src ? <Cover key={cover.src} src={cover.src} onFail={cover.fail} /> : <span className="pc-sized pc-complete-cover-art"><ClosedBook /></span>}
          <span className="pc-complete-stamp pc-sized"><Stamp /></span>
        </span>
      </div>

      {/* 오늘 만난 낱말 — 앞 땅에 받침을 대고 선 오린 글자(정본 §4.4) · 누르면 글자가 연기한다 */}
      <div className="pc-complete-met" lang="en" aria-hidden="true">
        {/* 오린 글자는 도장과 함께 일어서 보상 2.5초 안에 다 선다(정본 §6 보상 길이) */}
        {met.map((word, i) => (
          <span key={word} className="pc-complete-met-slot" data-new={isNew(word) || undefined}>
            <PaperCutWord word={word} base standDelay={1300 + i * 120} standStep={30} className={`pc-complete-met-word pc-complete-met-${i}`} />
            {isNew(word) && <span className="pc-complete-met-new pc-sized"><PaperStar /></span>}
          </span>
        ))}
      </div>
      {/* 화면 읽기: 오늘 만난 낱말 목록(처음 만난 것 표시) — 눈에는 위 오린 글자 */}
      {met.length > 0 && <ul className="pc-sr kids-sr" aria-label="오늘 만난 낱말">{met.map(word => <li key={word} lang="en">{word}{isNew(word) ? <span lang="ko"> (처음)</span> : null}</li>)}</ul>}
      <PaperTodayGrowth kinds={course.activities.map(activity => activity.kind)} />

      <nav className="pc-complete-actions" aria-label="다음에 할 것">
        <span className="pc-complete-action pc-complete-action-pip">
          <button type="button" className="pc-touch pc-sized pc-complete-pip" aria-label={`${heroName} 인사 다시 듣기`} onPointerDown={react('paper-flap')} onClick={() => onHello()}>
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
          <Link href={homeHref} className="pc-touch pc-sized pc-complete-home" aria-label={`${heroName}의 섬으로 돌아가기`} onPointerDown={react('paper-swish')}>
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
  const heroName = useHeroName()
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
          <Link href={homeHref} className="pc-touch pc-sized pc-complete-home" aria-label={`${heroName}의 섬으로 돌아가기`} onPointerDown={react('paper-swish')}>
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
