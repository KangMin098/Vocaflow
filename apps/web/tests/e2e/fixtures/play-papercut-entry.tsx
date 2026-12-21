// apps/web/tests/e2e/fixtures/play-papercut-entry.tsx
// FIXTURE ONLY (no auth, no server action, no DB). Real client components for the papercut screens that a
// read-only real-route run cannot reach: #player (listen-and-choose, KidsCoursePlayer without onCourseBegin),
// #complete (KidsComplete) and #map (PaperMap with a local six-island list built from the shipped catalog).
import { createRoot } from 'react-dom/client'
import { KidsCoursePlayer, KidsComplete } from '../../../src/components/kids/KidsApp'
import { PapercutRoot } from '../../../src/components/kids/papercut/PapercutRoot'
import { PaperMap } from '../../../src/components/kids/papercut/PaperMap'
import { KIDS_COURSES, KIDS_UNITS } from '../../../src/app/kids/_data/catalog'
import type { PlayIsland } from '../../../src/app/kids/_data/bundles'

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

function Scene() {
  if (scene === 'complete') return <KidsComplete course={course} />
  if (scene === 'map') return <PapercutRoot screen="map"><PaperMap islands={islands} units={KIDS_UNITS} currentUnitId={KIDS_UNITS[1]?.id ?? null} completedUnitIds={KIDS_UNITS.slice(0, 1).map(unit => unit.id)} openSeaBooks={0} courses={KIDS_COURSES} play={src => { void new Audio(src).play().catch(() => {}) }} startHref="#player" onClose={() => {}} /></PapercutRoot>
  return <KidsCoursePlayer course={course} initialProgress={0} />
}

createRoot(document.getElementById('root')!).render(
  <div className="kids-root" data-fixture-only="no-db" data-fixture-scene={scene} data-fixture-course={course.id} data-fixture-answer={answerKo} data-fixture-wrong={wrongKo}><Scene /></div>,
)
