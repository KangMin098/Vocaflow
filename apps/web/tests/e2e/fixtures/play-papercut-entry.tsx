// apps/web/tests/e2e/fixtures/play-papercut-entry.tsx
// FIXTURE ONLY (no auth, no server action, no DB). Real client components for the papercut screens, selected by location.hash:
//   #player   listen-and-choose (KidsCoursePlayer without onCourseBegin)
//   #complete KidsComplete
//   #map      PaperMap with a local six-island list built from the shipped catalog
//   #home     PaperHome with a real catalog course (cursor 1, one star, no-op callbacks)
//   #island   PaperMap whose island 1 has ≤5 levels × ≤6 units, so the island-1 game view (GameIsland1) can render — the check
//             script enters it by tapping island 1 ([data-island-no="1"]), the same way a child does
//   #book     KidsCoursePlayer opened on a course's book activity (PaperBook when the game art is on)
//   #motion-island  측정 전용: GameIsland1 의 장면 층(Pixi)을 그림 판정과 상관없이 바로 그린다(배경 = 판정 통과한 섬 1 길 그림).
//   #motion-sea     측정 전용: GameSea 의 장면 층(물·구름 그림자) — 섬 일곱 중 둘 열림, 지금 섬 1.
//             화면 단위 그림 스위치를 우회하는 것은 이 측정 화면뿐 — 제품 경로는 scenes.ts 그대로.
//   #tree     PlayGrowthTree inside the home sheet (.pc-sheet), with a local growth sample (same shape as growth-tree.test.tsx)
import { createRoot } from 'react-dom/client'
import { KidsCoursePlayer, KidsComplete } from '../../../src/components/kids/KidsApp'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { PaperMap } from '../../../src/components/kids/papercut/PaperMap'
import { PaperHome } from '../../../src/components/kids/papercut/PaperHome'
import { GameIsland1, GameSea, type IslandNode, type SeaIsland } from '../../../src/components/kids/papercut/game-art/GameMap'
import { GameArtContext } from '../../../src/components/kids/papercut/game-art/context'
import { PlayGrowthTree } from '../../../src/components/kids/PlayGrowthTree'
import { GameTreeOr } from '../../../src/components/kids/papercut/game-art/GameTree'
import { KIDS_COURSES, KIDS_UNITS } from '../../../src/app/kids/_data/catalog'
import { flatArt } from '../../../src/lib/play-content/flat-art'
import type { PlayIsland } from '../../../src/app/kids/_data/bundles'
import type { KidsUnit } from '../../../src/components/kids/contracts'
import type { PlayGrowth } from '../../../src/lib/play-content/growth'

const course = KIDS_COURSES.find(item => item.activities[0]?.kind === 'listen') ?? KIDS_COURSES[0]
const scene = location.hash.slice(1) || 'player'
const first = course.activities[0]
/** 상태 캡처가 맞는 보기·틀린 보기를 고르도록 aria-label(ko)을 표식으로 남긴다(화면에는 보이지 않는다). */
const answerKo = first?.kind === 'listen' ? first.choices.find(word => word.word === first.target.word)?.ko ?? '' : ''
const wrongKo = first?.kind === 'listen' ? first.choices.find(word => word.word !== first.target.word)?.ko ?? '' : ''
const titles = ['Sound', 'Letter', 'Phonics', 'Word', 'Sentence', 'Story']
const islands: PlayIsland[] = titles.map((title, index) => ({
  id: `${title.toLowerCase()}-island`, title, vLevel: 0,
  levels: index === 0 ? [0, 1].map(order => ({ id: `${title.toLowerCase()}-${order + 1}`, title: `${title} ${order + 1}`, order: order + 1, vLevel: 0, unitIds: KIDS_UNITS.slice(order * 3, order * 3 + 3).map(unit => unit.id) })) : [],
}))
const noop = () => {}
const playAudio = (src: string) => { void new Audio(src).play().catch(() => {}) }

/* #island — 섬 1 안 게임 지도는 레벨 ≤5 · 레벨마다 유닛 ≤6 일 때만 그린다. 출고 목록의 유닛(4개)을 차례로 되풀어
 * 다섯 레벨 × 여섯 자리를 채운다(되풀이한 유닛은 같은 낱말·이름에 id 만 「~n」을 붙인 지역 자료). 앞 일곱 자리는 마침, 여덟째가 지금 —
 * 그래서 마친 깃발 · 지금 자리 · 다음 자리 · 접힌(잠긴) 자리가 한 화면에 모두 보인다. */
const ISLAND_LEVELS = 5, UNITS_PER_LEVEL = 6
const islandUnits: KidsUnit[] = Array.from({ length: ISLAND_LEVELS * UNITS_PER_LEVEL }, (_, i) => {
  const base = KIDS_UNITS[i % KIDS_UNITS.length]
  const round = Math.floor(i / KIDS_UNITS.length)
  return round === 0 ? base : { ...base, id: `${base.id}~${round + 1}`, courseIds: [] }
})
const islandIslands: PlayIsland[] = titles.map((title, index) => ({
  id: `${title.toLowerCase()}-island`, title, vLevel: 0,
  levels: index === 0
    ? Array.from({ length: ISLAND_LEVELS }, (_, li) => ({ id: `${title.toLowerCase()}-${li + 1}`, title: `${title} ${li + 1}`, order: li + 1, vLevel: 0, unitIds: islandUnits.slice(li * UNITS_PER_LEVEL, li * UNITS_PER_LEVEL + UNITS_PER_LEVEL).map(unit => unit.id) }))
    : [],
}))
const ISLAND_DONE = 7

/* #book — 첫 활동이 책인 코스, 없으면 책 활동이 든 코스를 그 활동 번호에서 연다. */
const bookCourse = KIDS_COURSES.find(item => item.activities[0]?.kind === 'book') ?? KIDS_COURSES.find(item => item.activities.some(activity => activity.kind === 'book')) ?? course
const bookIndex = Math.max(0, bookCourse.activities.findIndex(activity => activity.kind === 'book'))

/* #home — 출고 목록의 첫 코스(오늘 코스 자리), 지금 활동 1 · 별 1. 길 끝 책 표지는 그 코스 책의 첫 장(KidsApp 과 같은 flatArt). */
const homeCourse = KIDS_COURSES[0]
const homeBook = homeCourse.activities.find(activity => activity.kind === 'book')
const homeCover = homeBook?.kind === 'book' && homeBook.pages[0]?.image ? flatArt(homeBook.pages[0].image) : null

/* #tree — growth-tree.test.tsx 의 growth() 견본과 같은 값(+ 논 날 수) */
const growth: PlayGrowth = {
  skills: { listen: { total: 20, today: 3, week: 8 }, speak: { total: 5, today: 0, week: 2 }, read: { total: 12, today: 1, week: 4 }, write: { total: 2, today: 0, week: 1 } },
  words: { known: 18, met: 40, next: 30, previous: 10 }, listening: { week: 70, lastWeek: 55 }, daysThisWeek: 3, playDays: 9,
}

/* #motion-island — 자리 30(구역 5 × 6), 마친 7 · 지금 1 · 다음(같은 구역) · 잠김 */
const motionNodes: IslandNode[] = Array.from({ length: 30 }, (_, i) => {
  const level = Math.floor(i / 6), index = i % 6
  const state: IslandNode['state'] = i < ISLAND_DONE ? 'done' : i === ISLAND_DONE ? 'now' : level <= Math.floor(ISLAND_DONE / 6) ? 'next' : 'locked'
  return { id: `m${i}`, name: `자리 ${i + 1}`, level, index, state, seed: i * 7919 }
})

const motionSea: SeaIsland[] = Array.from({ length: 7 }, (_, i) => ({ name: `섬 ${i + 1}`, ready: i < 2, here: i === 1, peek: i === 2, peekN: i === 2 ? 1 : 0 }))

function Scene() {
  if (scene === 'motion-sea') return (
    <PapercutRoot screen="map"><GameArtContext.Provider value={true}>
      <div className="pm-root pm-game" data-map-view="sea" data-art-scene="sea" data-art-on="on" style={{ position: 'fixed', inset: 0 }}>
        <GameSea islands={motionSea} openSea={false} pipState="idle" onIsland={noop} onBoat={noop} onHome={noop} onPoke={noop} listening={new URLSearchParams(location.search).get('listening') === '1'} />
      </div>
    </GameArtContext.Provider></PapercutRoot>
  )
  if (scene === 'motion-island') return (
    <PapercutRoot screen="map"><GameArtContext.Provider value={true}>
      <div className="pm-root pm-inside pm-game" data-map-view="island" data-art-scene="island" data-art-on="on" style={{ position: 'fixed', inset: 0 }}>
        <GameIsland1 nodes={motionNodes} currentHref="#island-start" onNode={noop} onPoke={noop} onBack={noop} listening={new URLSearchParams(location.search).get('listening') === '1'} />
      </div>
    </GameArtContext.Provider></PapercutRoot>
  )
  if (scene === 'complete') return <KidsComplete course={course} />
  if (scene === 'map') return <PapercutRoot screen="map"><PaperMap islands={islands} units={KIDS_UNITS} currentUnitId={KIDS_UNITS[1]?.id ?? null} completedUnitIds={KIDS_UNITS.slice(0, 1).map(unit => unit.id)} openSeaBooks={0} courses={KIDS_COURSES} play={playAudio} startHref="#player" onClose={() => {}} /></PapercutRoot>
  if (scene === 'island') return <PapercutRoot screen="map"><PaperMap islands={islandIslands} units={islandUnits} currentUnitId={islandUnits[ISLAND_DONE]?.id ?? null} completedUnitIds={islandUnits.slice(0, ISLAND_DONE).map(unit => unit.id)} openSeaBooks={0} courses={KIDS_COURSES} play={playAudio} startHref="#island-start" onClose={noop} /></PapercutRoot>
  if (scene === 'home') return (
    <PapercutRoot screen="home">
      <PaperHome course={homeCourse} cursor={1} complete={false} stars={1} startHref="#home-start" onBlocked={noop}
        todayBookCover={homeCover} onTodayBook={noop} onBooks={noop} onPlay={noop} onMe={noop} onMap={noop} onAdult={noop}
        shopOpen={false} onShop={null} play={playAudio} playingAudio={null} />
    </PapercutRoot>
  )
  if (scene === 'book') return <KidsCoursePlayer course={bookCourse} initialProgress={bookIndex} />
  if (scene === 'tree') return (
    <PapercutRoot screen="home">
      {/* 게임 그림 켬 + 나무 그림이 다 모이면 종이 공예 나무(GameTree) — 실제 화면(KidsApp 겹 화면) 연결은 소유 밖이라 고정 화면에서만 */}
      <GameTreeOr growth={growth} onOpen={noop} onClose={noop}><div className="pc-sheet" role="dialog" aria-label="핍의 집"><PlayGrowthTree growth={growth} onNextPlay={noop} /></div></GameTreeOr>
    </PapercutRoot>
  )
  return <KidsCoursePlayer course={course} initialProgress={0} />
}

createRoot(document.getElementById('root')!).render(
  <div className="kids-root" data-fixture-only="no-db" data-fixture-scene={scene} data-fixture-course={scene === 'book' ? bookCourse.id : scene === 'home' ? homeCourse.id : course.id} data-fixture-answer={answerKo} data-fixture-wrong={wrongKo}><Scene /></div>,
)
