// apps/web/src/components/kids/PlayHeroes.tsx
// 레벨마다 다른 주인공(PLAY_CHARACTER_GROWTH_DESIGN §13 · 게시판 §78)의 앱 쪽 — 단계와 고른 주인공을 장면에 넘기고, 고르는 화면 셋을 띄우고, 홈의 짓기 칸을 놓는다.
// 단계는 마친 유닛에서 매번 셈한다(저장 없음). 고른 아이 · 되돌린 「나」 · 지은 말은 이 기기(lib/play-device/hero-picks)와
// 서버 칸(57차 · kids_child_profiles.hero_picks)에 둔다 — 둘이 다르면 늦게 고친 쪽. 횟수 · 점수는 어디에도 두지 않는다.
// 아이 화면에는 글이 없다(단추 이름은 영어). 지닌 것 · 재주 · 지은 말은 주인공을 바꿔도 그대로다.
'use client'
import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { KidsCourse } from './contracts'
import { CURRICULUM_UNITS } from '@/lib/play-content/curriculum-plan'
import {
  ageBandOf, deviceMemory, doneWords, EMPTY_HEROES, growthAfterUnit, growthAtUnit, meetAfterIsland, meetBefore, meetOnOpen, meetOrder, metThrough, readHeroes, reconcileHeroes, storeHeroes, typingFor, writeHeroes,
  type AgeBand, type HeroStore,
} from '@/lib/play-device/hero-picks'
import { WORD_ART } from './papercut/game-art/word-art.generated'
import { reducedMotion } from './papercut/PapercutRoot'
import { setCraft } from './papercut/motion/craft/craft-state'
import { friendWords } from './papercut/motion/craft/friends'
import type { Group, Who } from './papercut/motion/grow/cast'
import { growthNow, pokeGrowth, setGrowth, watchGrowth, type Growth } from './papercut/motion/grow/growth'
import { growthOf } from './papercut/motion/grow/progress'
import type { TrickWord } from './papercut/motion/grow/tricks'
import { UnitEndGate, type UnitEndMeet } from './papercut/motion/day/UnitEndGate'
import { endsUnit } from './papercut/motion/day/unit-end'
import { layeredOf, setNewHeroes } from './papercut/motion/rig/layered-art'
import { grownPicks, pickOnOpen, setHeroNames } from '@/lib/play-world/friends/hero-looks'
import { islandMotionUrls, setFlipStorage } from '@/lib/play-world/motion/flip-assets'
import { setWordAnime } from '@/lib/play-content/flat-art'
import { setFriendBlink } from './papercut/motion/rig/sheet-buddy'
import { ROSTER } from '@/lib/play-world/friends/roster'
import { prefetchDay, withPictures } from '@/lib/play-device/day-prefetch'

const MeetMoment = dynamic(() => import('./papercut/motion/cast/MeetMoment').then(m => m.MeetMoment), { ssr: false })
const PipTricks = dynamic(() => import('./papercut/motion/grow/PipTricks').then(m => m.PipTricks), { ssr: false })
const PipMaker = dynamic(() => import('./papercut/motion/craft/PipMaker').then(m => m.PipMaker), { ssr: false })

const ZERO: Growth = { islandsDone: 0, levelsDone: 0 }
/** 낱말 → 판정 통과 그림. 없으면 craft-state 가 뜻 장면의 그림판 칸을 찾는다 */
export const heroPictureOf = (word: string): string | null => WORD_ART[word.toLowerCase()] ?? null

/** 마지막으로 값을 넘긴 아이 · 그 아이가 마친 유닛 · 나이대. 화면을 옮겨도(같은 탭) 남는다. 저장하지 않는다 */
let session: { child: string; done: readonly string[]; band: AgeBand | null } | null = null
/** 61차 PLAY_FRIENDS: 켜지면 한 아이가 세 모습으로 자란다(첫 모습의 고른 아이 → 같은 결의 무리 2 · 3). 꺼져 있으면 무리마다 고른 아이(지금 그대로) */
let friendsMode = false
/** 63차 3: 켜지면 주인공 판을 Storage 그림으로(고르기 · 홈 · 만남 · 자람 · 등대가 같은 그림) */
/** 64차 걷기: 서버에서는 요청마다 값을 바꾸지 않는다 — 모듈 전역이 다음 요청(다른 아이 · 다른 보호자)으로 새지 않게 프로세스의 스위치 값만 쓴다 */
export function setHeroFriends(given: boolean): void { const on = typeof window === 'undefined' ? process.env.PLAY_FRIENDS === '1' : given; friendsMode = on; setHeroNames(on); setFlipStorage(on); setWordAnime(on); setFriendBlink(on) /* 64차 4B */; if (setNewHeroes(on) && typeof window !== 'undefined') queueMicrotask(pokeGrowth) /* 64차: D2 새 주인공 그림 · 한 아이가 자람도 이 스위치 아래 */ }
/** 63차 3: 지금 섬에 쓸 움직임 그림만 미리 받는다(그 섬의 모습 · 섬 3 · 5 는 자란 모습 · 그 섬 말벗) */
export function prefetchIslandMotion(store: HeroStore, growth: Growth): void {
  const urls = islandMotionUrls(Math.min(6, growth.islandsDone + 1), store.picks, ROSTER)
  if (urls.length) void prefetchDay(withPictures({ audio: [], pictures: [] }, urls)).catch(() => {})
}
/** 62차 PLAY_FRIENDS: 섬 3 · 5 를 떠난 뒤 자라는 장면의 두 모습 — 앞 무리의 모습 → 같은 아이의 그 무리 모습.
 *  두 모습의 층 그림(rig/layered.json · layeredOf)이 다 등록됐을 때만 연다(게시판 §109 · 지금 그림이면 다른 동물로 바뀌어 보인다). 아니면 null — 모습은 홈에서 조용히 바뀐다 */
export function growAt(store: HeroStore, group: Group): { from: Who; to: Who } | null {
  if (group < 2) return null
  const looks = grownPicks(store.picks), from = looks[(group - 1) as Group], to = looks[group]
  return from && to && layeredOf(from) && layeredOf(to) ? { from, to } : null
}
/** 장면에 넘길 무리별 이름 */
export const scenePicks = (store: HeroStore): HeroStore['picks'] => (friendsMode ? grownPicks(store.picks) : store.picks)

/** 장면이 읽는 두 값(자란 만큼 · 지은 모습)을 넘긴다 */
function hand(store: HeroStore, growth: Growth, done: readonly string[]): void {
  setGrowth({ islandsDone: growth.islandsDone, levelsDone: growth.levelsDone, picks: scenePicks(store), ...(store.me ? { me: store.me } : {}) })
  setCraft(store.say ?? '', { words: doneWords(new Set(done), CURRICULUM_UNITS), friends: friendWords(growth.islandsDone), pictureOf: heroPictureOf })
}
/** 57차: 자란 만큼(무리)을 셀 유닛 — 마친 유닛 + 지금 유닛 앞의 유닛. 레벨을 골라 섬 4 에 바로 선 아이도 코스 화면(heroesAtCourse)과 같은 무리가 된다.
 *  지은 말의 낱말(doneWords)은 실제로 마친 유닛만 쓴다 */
export function placedDone(done: readonly string[], currentUnitId?: string | null): string[] {
  const at = currentUnitId ? CURRICULUM_UNITS.findIndex(u => u.id === currentUnitId) : -1
  return at < 0 ? [...done] : [...new Set([...CURRICULUM_UNITS.slice(0, at).map(u => u.id), ...done])]
}
/** 앱을 열 때(홈). 아이가 없으면(로그아웃 · 미리보기) 둘 다 0 */
export function heroesAtOpen(child: string | null, done: readonly string[] | null, band: AgeBand | null = null, currentUnitId?: string | null): { store: HeroStore; growth: Growth } {
  if (!child || !done) { session = null; hand(EMPTY_HEROES, ZERO, []); return { store: EMPTY_HEROES, growth: ZERO } }
  const store = readHeroes(deviceMemory(), child), growth = growthOf(new Set(placedDone(done, currentUnitId)), CURRICULUM_UNITS)
  session = { child, done, band }; hand(store, growth, done); return { store, growth }
}
/** 코스 화면을 홈을 거치지 않고 연 때 — 같은 아이의 값이 이미 있으면 그대로 */
export function heroesAtCourse(child: string, unitId: string | null | undefined): void {
  if (!child || session?.child === child || !unitId) return
  const at = CURRICULUM_UNITS.findIndex(u => u.id === unitId); if (at < 0) return
  const done = CURRICULUM_UNITS.slice(0, at).map(u => u.id)
  session = { child, done, band: null }; hand(readHeroes(deviceMemory(), child), growthAtUnit(unitId, CURRICULUM_UNITS), done)
}
/** 유닛을 마친 뒤(마침 장면이 다 끝난 때) */
export function heroesAtUnitEnd(child: string, unitId: string | null | undefined): void {
  if (!child || !unitId) return
  const same = session?.child === child ? session : null, at = CURRICULUM_UNITS.findIndex(u => u.id === unitId); if (at < 0) return
  const done = same ? [...new Set([...same.done, unitId])] : CURRICULUM_UNITS.slice(0, at + 1).map(u => u.id)
  const growth = growthAfterUnit(unitId, CURRICULUM_UNITS, same ? same.done : null, same ? growthNow() : ZERO)
  session = { child, done, band: same?.band ?? null }; hand(readHeroes(deviceMemory(), child), growth, done)
}

/** 홈: 열 때 값을 넘기고, 처음 · 이미 지난 무리의 만남을 한 번 띄운다 */
/** 57차: 서버에 올리는 함수(hero-actions saveHeroPicks). 서버에 남은 값을 돌려준다. 실패 · 칸 없음은 null */
export type HeroSync = (childId: string, value: HeroStore) => Promise<HeroStore | null>

export function useHomeHeroes(child: string | null, done: readonly string[] | undefined, schoolGrade?: number | null, currentUnitId?: string | null, server?: unknown, sync?: HeroSync, friends = false) {
  setHeroFriends(friends)
  const band = ageBandOf(schoolGrade), key = `${done?.join(',')}|${currentUnitId ?? ''}`, [store, setStore] = useState<HeroStore>(EMPTY_HEROES), [growth, setLocal] = useState<Growth>(ZERO), [meet, setMeet] = useState<Group | null>(null)
  const now = useRef(store); now.current = store
  const syncRef = useRef(sync); syncRef.current = sync
  /** 서버로 올리고, 다른 기기에서 더 늦게 고친 값이 남아 있었으면 그 값을 이 기기에도 쓴다 */
  const push = useCallback((id: string, value: HeroStore) => {
    void syncRef.current?.(id, value).then(kept => {
      if (!kept?.at || !now.current.at || Date.parse(kept.at) <= Date.parse(now.current.at)) return
      storeHeroes(deviceMemory(), id, kept); now.current = kept; setStore(kept)
      setGrowth({ islandsDone: growthNow().islandsDone, levelsDone: growthNow().levelsDone, picks: scenePicks(kept), ...(kept.me ? { me: kept.me } : {}) })
    }).catch(() => {})
  }, [])
  useEffect(() => {
    // 기기 값과 서버 값을 견줘 늦게 고친 쪽을 이 기기에 적은 뒤 연다. 기기가 늦으면 서버로 올린다
    if (child && done) {
      const r = reconcileHeroes(readHeroes(deviceMemory(), child), server ?? null, new Date().toISOString())
      storeHeroes(deviceMemory(), child, r.use)
      if (r.push) push(child, r.push)
    }
    const opened = heroesAtOpen(child, done ?? null, band, currentUnitId); if (friends && child) prefetchIslandMotion(opened.store, opened.growth); setStore(opened.store); setLocal(growthNow()); setMeet(child && done ? (friends ? pickOnOpen(opened.store.picks, opened.store.met) : meetOnOpen(opened.growth.islandsDone, opened.store)) : null)
  }, [child, key, band, friends]) // eslint-disable-line react-hooks/exhaustive-deps -- done 은 key 로 본다 · 서버 값은 열 때 한 번
  useEffect(() => watchGrowth(() => setLocal(growthNow())), [])
  const save = useCallback((change: Partial<HeroStore>) => {
    if (!child) return
    const next = writeHeroes(deviceMemory(), child, now.current, { ...change, at: new Date().toISOString() }); now.current = next; setStore(next)
    setGrowth({ islandsDone: growthNow().islandsDone, levelsDone: growthNow().levelsDone, picks: scenePicks(next), ...(next.me ? { me: next.me } : {}) })
    push(child, next)
  }, [child, push])
  return {
    growth, store, band, meet, typing: typingFor(schoolGrade),
    /** 만남에서 고른 아이(한 번). 고르지 않고 닫히면 부르지 않는다 → 첫째 */
    onPick: (who: Who) => { if (meet) save({ picks: { [meet]: who } }) },
    /** 만남이 끝남 — 다시 띄우지 않는다 */
    onMeetEnd: () => { if (meet) save({ met: metThrough(now.current, meet) }); setMeet(null) },
    /** 홈에서 앞선 주인공을 「나」로 되돌림 */
    onMe: (who: Who) => save({ me: who }),
    onSay: (line: string) => save({ say: line }),
    /** 61차 PLAY_FRIENDS: 홈에서 주인공을 바꾼다 — 넷 가운데 첫 모습을 다시 고른다(지금 모습은 섬 수에서 셈) */
    onChangeHero: friends && child ? () => setMeet(1) : undefined,
  }
}

/** 고르는 화면 하나(글 없음). 화면 전체를 덮는다 */
export function HeroMeet({ group, store, band, onPick, onEnd }: { group: Group; store: HeroStore; band: AgeBand | null; onPick: (who: Who) => void; onEnd: () => void }) {
  const [reduced] = useState(() => reducedMotion()), before = useMemo(() => meetBefore(group, store), [group, store]), order = useMemo(() => meetOrder(group, band), [band, group])
  return <div role="dialog" aria-modal="true" aria-label="Meet" data-hero-meet={group} style={{ position: 'fixed', inset: 0, zIndex: 70, background: '#a9d9f5' }}>
    <MeetMoment group={group} before={before} order={order} reduced={reduced} onPick={onPick} onEnd={onEnd} />
  </div>
}

/** 홈의 한 칸: 재주(PipTricks) 곁에 짓기(PipMaker). 둘 다 아직 보일 것이 없으면 스스로 자리를 차지하지 않는다 */
export function PipCorner({ growth, store, words, audioOf, typing, paused, quiet, onMe, onSay }: {
  growth: Growth; store: HeroStore; words: readonly string[]; audioOf?: (word: string) => string | undefined; typing: boolean; paused?: boolean; quiet?: boolean
  onMe: (who: Who) => void; onSay: (line: string) => void
}) {
  const full = useMemo(() => ({ ...growth, picks: store.picks, ...(store.me ? { me: store.me } : {}) }), [growth, store.me, store.picks])
  return <section className="play-pip-corner" aria-label="Pip" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', alignItems: 'start', margin: '0 0 16px' }}>
    <PipTricks growth={full} audioOf={audioOf ? (w: TrickWord) => audioOf(w) : undefined} paused={paused} quiet={quiet} />
    <PipMaker growth={full} words={words} pictureOf={heroPictureOf} audioOf={audioOf} value={store.say ?? ''} onSay={onSay} onMe={onMe} typing={typing} paused={paused} quiet={quiet} />
  </section>
}

/** 코스 화면을 열 때 값을 넘긴다(홈을 거치지 않았을 때만) */
export function useCourseHeroes(child: string, unitId: string | null | undefined, friends = false): void {
  setHeroFriends(friends) // 64차 걷기: 첫 그림부터 서버와 같은 값(효과에서만 켜면 코스 화면 주소가 어긋났다)
  useEffect(() => { setHeroFriends(friends); heroesAtCourse(child, unitId) }, [child, unitId, friends])
}

/** 유닛을 마친 뒤 한 번 — 마침 화면이 서는 때 자란 만큼을 다시 넘긴다(그 전에 바꾸면 떠나는 장면에 새 주인공이 선다) */
function AfterUnit({ child, course, children }: { child: string; course: KidsCourse; children: ReactNode }) {
  useEffect(() => { if (endsUnit(course)) heroesAtUnitEnd(child, course.unitId) }, [child, course])
  return <>{children}</>
}
/** UnitEndGate + 섬 3 · 5 를 떠난 뒤의 만남 */
export function HeroUnitEndGate({ child, course, enabled, short, verbAudio, children }: { child: string; course: KidsCourse; enabled: boolean; short?: boolean; verbAudio?: (word: string) => string | undefined; children: ReactNode }) {
  const meetAfter = useCallback((island: number): UnitEndMeet | null => {
    const memory = deviceMemory(); let store = readHeroes(memory, child); const group = meetAfterIsland(island, store)
    if (!group) return null
    // 62차 PLAY_FRIENDS: 섬 3 · 5 뒤에는 고르지 않는다 — 같은 아이가 자라는 장면(D2 GrowMoment). 본 뒤 다시 띄우지 않는다
    if (friendsMode) {
      const grow = growAt(store, group)
      if (!grow) { writeHeroes(memory, child, store, { met: metThrough(store, group) }); return null }
      return { group, before: [], grow, onPick: () => {}, onEnd: () => { store = writeHeroes(memory, child, store, { met: metThrough(store, group) }) } }
    }
    return {
      group, before: meetBefore(group, store), order: meetOrder(group, session?.child === child ? session.band : null),
      onPick: who => { store = writeHeroes(memory, child, store, { picks: { [group]: who } }) },
      onEnd: () => { store = writeHeroes(memory, child, store, { met: metThrough(store, group) }) },
    }
  }, [child])
  return <UnitEndGate course={course} enabled={enabled} short={short} verbAudio={verbAudio} meetAfter={meetAfter}><AfterUnit child={child} course={course}>{children}</AfterUnit></UnitEndGate>
}
