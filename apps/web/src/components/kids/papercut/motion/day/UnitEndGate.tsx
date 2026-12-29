// apps/web/src/components/kids/papercut/motion/day/UnitEndGate.tsx
// 유닛 마침 — 유닛의 마지막 날, 하루 마침 화면 앞에서 섬의 상징물에 조각 하나가 붙는다(서른 조각이면 다 지어진다). 레벨을 모르는 유닛은 지도와 같은 깃발 하나가 꽂힌다.
// 매일의 마침(책이 덮이고 도장)은 앱의 것이고 여기서 겹치지 않는다. 기록·보상을 만들지 않는다.
// 꺼짐(enabled=false) · 마지막 날이 아님 · 표에 없는 유닛 · 그림이 늦음 → 곧바로 children. 마침 화면을 막지 않는다.
'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { activityWords, type KidsCourse } from '@/components/kids/contracts'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { reducedMotion } from '../../PapercutRoot'
import { releaseHold } from '../../game-art/hold'
import type { FlagInput } from '../world/island-scene'
import { PIECES, SYMBOLS, hasSymbol, pieceNumber, type SymbolIsland } from '../symbol/plan'
import { growInto } from '../grow/growth'
import { trickAtEnd } from '../grow/progress'
import { TRICK_ATLAS } from '../grow/trick-actor'
import type { TrickWord } from '../grow/tricks'
import { friendArt, friendOf } from '../rig/friend-rig'
import type { Group, Who } from '../grow/cast'
import { ARRIVAL_WAIT_MS, loadPassage, MELT_MS, passageImages, passagesAfter, PassageRun } from './passage'
import { endsUnit, unitFlagLength, unitPlace, unitWord } from './unit-end'
import '../../fonts/play-fonts.css'

const P = '/kids/papercut'
const loadFlag = () => import('../world/IslandOpening').then(m => m.UnitFlag)
const loadPlan = () => Promise.all([import('@/lib/play-content/curriculum-plan'), import('../../game-art/word-art.generated')])
const UnitFlag = dynamic(loadFlag, { ssr: false })
const loadSymbol = () => import('../symbol/SymbolMoment').then(m => m.SymbolGrow)
const SymbolGrow = dynamic(loadSymbol, { ssr: false })
const GrowMoment = dynamic(() => import('../cast/OneMoment').then(m => m.GrowMoment), { ssr: false })
const MeetMoment = dynamic(() => import('../cast/MeetMoment').then(m => m.MeetMoment), { ssr: false })
/** 섬 3 · 5 를 떠난 바로 뒤에 다음 무리를 만난다(게시판 §78). 부르는 쪽이 고른 아이를 기기에 둔다 */
export type UnitEndMeet = { group: Group; before: readonly Who[]; order?: readonly Who[]; /** 있으면 고르지 않고 같은 아이가 자란다(섬 3 · 5 마침). to 는 selfAt(from, group). onPick 은 부르지 않는다 */ grow?: { from: Who; to: Who }; onPick: (who: Who) => void; onEnd: () => void }
const symbolAssets = (island: SymbolIsland) => { const friend = friendOf(island); return { atlas: `${P}/symbol/${SYMBOLS[island].name}-atlas.webp`, pip: `${P}/body/body-atlas.webp`, machine: `${P}/machine/machine-atlas.webp`, sky: `${P}/weather/sky-bg.webp`, field: `${P}/weather/field.webp`, ...(friend ? { friend: { name: friend, atlas: friendArt(friend) } } : {}) } }
const SEA = {
  bg: `${P}/world/sea-bg.webp`, waves: [`${P}/world/sea-wave-1.webp`, `${P}/world/sea-wave-2.webp`] as const,
  clouds: [`${P}/map-cloud-a.webp`, `${P}/map-cloud-b.webp`, `${P}/map-cloud-c.webp`] as const, boat: `${P}/map-boat.webp`,
  pipSheet: `${P}/pip-sheet-walk.webp`, pipSit: `${P}/castle/pip-sit.webp`, pipCheer: `${P}/pip-pose-cheer.webp`,
}
const FLAGS = [`${P}/flag-a.webp`, `${P}/flag-b.webp`, `${P}/flag-c.webp`] as const
const flagFriend = (island: number) => { const name = friendOf(island); return name ? { name, atlas: friendArt(name) } : undefined }
const islandArt = (n: number) => `${P}/map-island-${n}.webp`
/** 이보다 오래 준비가 안 되면 기다리지 않고 마침 화면으로 */
export const FLAG_WAIT_MS = 1800
/** 소리가 끝났다는 소식이 없어도 이만큼만 기다린다 */
const SAY_LIMIT_MS = 5000
/** 다 본 뒤 잠깐 머무는 시간 */
const REST_MS = 700

/** 서른째 조각이면 그 섬을 다 마친 것이다 */
const islandDone = (symbol: { n: number } | null) => symbol?.n === PIECES

/** 이 코스가 그 낱말을 들려줄 때 쓰는 녹음 */
const courseWordAudio = (course: KidsCourse, word: string) => course.activities.flatMap(a => activityWords(a)).find(w => w.word.toLowerCase() === word)?.audio

async function plan(course: KidsCourse) {
  const [table, art] = await loadPlan()
  const place = unitPlace(course.unitId ?? '', table.CURRICULUM_UNITS)
  const level = table.CURRICULUM_UNITS.find(u => u.id === course.unitId)?.levelOrder
  const symbol = place && level && hasSymbol(place.islandNo) ? { island: place.islandNo, n: pieceNumber(level, place.unitInLevel) } : null
  const trick = symbol && level && place ? trickAtEnd(level, place.unitInLevel) : null
  return place ? { place, symbol, trick, said: unitWord(course, art.WORD_ART) } : null
}
/** 낱말 카드(.gb-word · 읽기 글꼴 Andika 700)의 글꼴 — 늦게 오면 다른 글꼴로 떴다가 바뀌었다(게시판 §82). 받을 때까지 기다리되 FONT_WAIT_MS 를 넘기지 않는다 */
export const FONT_WAIT_MS = 600
export function readFont(fonts: Pick<FontFaceSet, 'load'> | undefined = typeof document === 'undefined' ? undefined : document.fonts, wait = FONT_WAIT_MS): Promise<void> {
  if (!fonts) return Promise.resolve()
  return Promise.race([fonts.load("700 78px 'Andika'", 'Aa').then(() => undefined, () => undefined), new Promise<void>(res => { setTimeout(res, wait) })])
}
/** 마지막 활동에 들어갈 때 부른다 — 깃발 장면의 코드와 그림을 미리 받아 빈 화면을 없앤다. 유닛의 마지막 날이 아니면 아무것도 받지 않는다. */
export function prefetchUnitEnd(course: KidsCourse): void {
  if (!endsUnit(course)) return
  void readFont()
  void Promise.all([plan(course), import('pixi.js')]).then(([p]) => {
    if (!p) return
    void (p.symbol ? loadSymbol() : loadFlag()).catch(() => undefined)
    const friend = flagFriend(p.place.islandNo)
    if (!p.symbol && friend) { const image = new Image(); image.src = friend.atlas }
    if (islandDone(p.symbol)) { void loadPassage().catch(() => undefined); for (const src of passageImages(passagesAfter(p.place.islandNo))) { const img = new Image(); img.src = src } }
    for (const src of p.symbol ? [...Object.values(symbolAssets(p.symbol.island)).map(a => (typeof a === 'string' ? a : a.atlas)), ...(p.said ? [p.said.picture] : []), ...(p.trick ? [TRICK_ATLAS] : [])] : [SEA.bg, ...SEA.waves, ...SEA.clouds, SEA.boat, SEA.pipSheet, SEA.pipSit, SEA.pipCheer, ...FLAGS, islandArt(p.place.islandNo), ...(p.said ? [p.said.picture] : [])]) { const img = new Image(); img.src = src }
  }).catch(() => undefined)
}

type Show = { flag: FlagInput; symbol: { island: SymbolIsland; n: number } | null; trick: TrickWord | null; line?: { text: string; /** 없으면 글만 뜬다 */ audio?: string }; length: 'full' | 'short'; reduced: boolean }
export function UnitEndGate({ course, enabled, short = false, verbAudio, meetAfter, children }: { course: KidsCourse; /** 섬을 마치고 떠난 뒤 만날 무리. 없거나 null 이면 곧바로 마침 화면 */ meetAfter?: (island: number) => UnitEndMeet | null; /** 재주 동사의 검증된 녹음(앞 유닛의 낱말일 수 있어 밖에서 받는다). 없으면 글만 뜬다 */ verbAudio?: (word: string) => string | undefined; /** 움직임이 켜졌는가(코스 스냅샷의 motion) */ enabled: boolean; /** 이야기가 나오는 날 — 늘 짧은 판(M5). 하루 한 번 길게 기록은 남기지 않는다 */ short?: boolean; children: ReactNode }) {
  const [state, setState] = useState<'ask' | Show | 'done'>(() => (enabled && endsUnit(course) ? 'ask' : 'done'))
  const { play } = useKidsAudio(4000)
  const frame = useRef<HTMLDivElement>(null)
  const ready = useRef(false), rest = useRef<ReturnType<typeof setTimeout> | null>(null)
  const finish = useCallback(() => setState('done'), []), [sailing, setSailing] = useState(false), [behind, setBehind] = useState(false), [sunk, setSunk] = useState(false), afloat = useRef(false), [meeting, setMeeting] = useState<UnitEndMeet | null>(null), meets = useRef(meetAfter); meets.current = meetAfter
  const waiting = state !== 'done', verbs = useRef(verbAudio); verbs.current = verbAudio
  useEffect(() => {
    if (state !== 'ask') return
    let live = true
    Promise.all([plan(course), readFont()]).then(([p]) => {
      if (!live) return
      if (!p) { finish(); return }
      let storage: Storage | null = null
      try { storage = window.localStorage } catch { storage = null }
      const length = short ? 'short' : unitFlagLength(storage, new Date()), trick = length === 'full' ? p.trick : null
      setState({ symbol: p.symbol, trick, flag: { ...p.place, flags: FLAGS, picture: p.said?.picture, friend: flagFriend(p.place.islandNo) }, line: trick ? { text: trick, audio: courseWordAudio(course, trick) ?? verbs.current?.(trick) } : p.said ? { text: p.said.word.word, audio: p.said.word.audio } : undefined, length, reduced: reducedMotion() })
    }, () => { if (live) finish() })
    return () => { live = false }
  }, [course, finish, short, state])
  useEffect(() => {
    if (!waiting) return
    const late = setTimeout(() => { if (!ready.current) finish() }, FLAG_WAIT_MS)
    return () => { clearTimeout(late); if (rest.current) clearTimeout(rest.current) }
  }, [finish, waiting])
  if (state === 'done') return <>{children}</>
  /** 떠나는 장면이 끝나면: 만날 무리가 있으면 그 장면, 없으면 마침 */
  /** 한 아이가 자라는 주인공이면 고르지 않고 자라는 장면을 연다 */
  const grow = meeting ? meeting.grow ?? growInto(meeting.group) : null
  const left = () => { const m = state !== 'ask' ? meets.current?.(state.flag.islandNo) ?? null : null; if (m) setMeeting(m); else finish() }
  const passage = state !== 'ask' && islandDone(state.symbol)
  const line = state === 'ask' ? undefined : state.line
  const show = {
    line: line && { text: line.text, play: () => new Promise<void>(res => { if (!line.audio) { res(); return } setTimeout(res, SAY_LIMIT_MS); void play(line.audio, { rate: 1, onEnd: () => res() }) }) },
    onReady: () => {
      // 앞 종이 장면(마지막 활동 · 한 번 더)은 떠날 때 붙잡기로 최고 층에 남는다. 이 틀은 종이 장면이 아니라 그것을 걷지 않아 붙잡기 상한(약 3.8초) 동안
      // 깃발(약 4.8초)이 가려졌다(26차 /dev/play-day). 깃발이 그려질 준비가 되면 걷는다 — 그 전까지는 붙잡은 앞 장면이 빈 바탕을 가린다.
      ready.current = true; releaseHold(frame.current); setTimeout(() => setBehind(true), 900) // 상징물이 돌기 시작한 뒤 한가할 때 바다를 세운다
    },
    onEnd: () => { rest.current = setTimeout(passage ? () => { setSailing(true); setTimeout(() => setSunk(true), MELT_MS + 60); rest.current = setTimeout(() => { if (!afloat.current) finish() }, ARRIVAL_WAIT_MS) } : finish, REST_MS) },
  }
  return (
    <div ref={frame} data-unit-end="" style={{ position: 'fixed', inset: 0, zIndex: 60, background: '#9fd6f2' }}>
      {/* 섬을 다 마친 날: 다 지은 상징물이 옅어지며 바다가 드러난다. 떠나는 장면은 그 뒤에 미리 서 있다 */}
      {passage && behind && <PassageRun steps={passagesAfter(state.flag.islandNo)} go={sailing} length={short ? 'short' : 'full'} reduced={state.reduced} onReady={() => { afloat.current = true }} onEnd={left} />}
      {meeting && state !== 'ask' && <div data-meet={meeting.group} style={{ position: 'absolute', inset: 0, zIndex: 20 }}>{grow ? <GrowMoment from={grow.from} to={grow.to} reduced={state.reduced} onEnd={() => { meeting.onEnd(); finish() }} /> : <MeetMoment group={meeting.group} before={meeting.before} order={meeting.order} reduced={state.reduced} onPick={meeting.onPick} onEnd={() => { meeting.onEnd(); finish() }} />}</div>}
      <div aria-hidden={sailing || undefined} style={{ position: 'absolute', inset: 0, zIndex: 9, opacity: sailing ? 0 : 1, transition: state !== 'ask' && state.reduced ? 'none' : `opacity ${MELT_MS}ms ease`, pointerEvents: sailing ? 'none' : 'auto' }}>
      {state !== 'ask' && !sunk && (state.symbol
        ? <SymbolGrow assets={symbolAssets(state.symbol.island)} island={state.symbol.island} n={state.symbol.n} picture={state.flag.picture} trick={state.trick ?? undefined} length={state.length} reduced={state.reduced} {...show} />
        : <UnitFlag assets={SEA} island={islandArt(state.flag.islandNo)} flag={state.flag} length={state.length} reduced={state.reduced} {...show} />)}
      </div>
    </div>
  )
}
