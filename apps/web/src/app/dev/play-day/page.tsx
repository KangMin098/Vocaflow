// apps/web/src/app/dev/play-day/page.tsx
// 하루 흐름에 끼운 톱니문·유닛 깃발 개발 화면 — 앱의 진짜 코스 화면(PlayCourseView)에 가짜 저장을 물려 돌린다. 프로덕션 404.
// ?unit=<섬 1~6 유닛 id(i2- · i3- · i4- · i5- · i6- 머리로 섬을 고른다)> · ?day=1~5(그날의 진짜 활동 모두 — 낱말 뜻 장면까지) · ?motion=off(움직임 끔) · ?child=<시험 이름>(이 기기에 고른 주인공 · 기본 dev-play-day — 그 섬까지 자란 주인공으로 걷는다) · day 가 없으면 듣고 고르기 둘만 남긴 짧은 마지막 날이다. 아이 기록·DB 를 건드리지 않는다.
import '@fontsource/jua/400.css'
import '@/components/kids/kids.css'
import '@/components/kids/kids-tablet.css'
import '@/components/kids/kids-guardian.css'
import '@/components/kids/kids-delight.css'
import '@/components/kids/kids-world.css'
import '@/components/kids/play-board.css'
import '@/components/kids/kids-course-trail.css'
import '@/components/kids/kids-home-dock.css'
import '@/components/kids/play-library.css'
import '@/components/kids/play-screens.css'
import '@/components/kids/play-landscape.css'
import '@/components/kids/play-motion.css'
import '@/components/kids/play-rotate.css'
import { notFound } from 'next/navigation'

import { buildIslandOne } from '@/lib/play-content/island-one'
import { buildLetterIsland } from '@/lib/play-content/letter-island'
import { buildPhonicsIsland } from '@/lib/play-content/phonics-island'
import { buildSentenceIsland } from '@/lib/play-content/sentence-island.draft'
import { buildStoryIsland } from '@/lib/play-content/story-island.draft'
import { buildWordIsland } from '@/lib/play-content/word-island.draft'
import { gateOffered } from '@/lib/play-content/motion-places'
import { WATCH_STORIES } from '@/lib/play-content/watch-story'

import { devChildOf } from './dev-child'
import { PlayDayDev } from './day'

export const dynamic = 'force-dynamic'

/** 유닛 id 머리 → 그 섬 생성기(개발 화면만 · 발행 꾸러미와 같은 생성기). */
const BUILDERS: readonly [string, () => ReturnType<typeof buildIslandOne>][] = [['i2-', buildLetterIsland], ['i3-', buildPhonicsIsland], ['i4-', buildWordIsland], ['i5-', buildSentenceIsland], ['i6-', buildStoryIsland]]

export default function Page({ searchParams }: { searchParams: { unit?: string; day?: string; motion?: string; story?: string; resume?: string; child?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const unit = searchParams.unit ?? 'my-room', { courses, units } = (BUILDERS.find(([head]) => unit.startsWith(head))?.[1] ?? buildIslandOne)()
  const own = courses.filter(c => c.unitId === unit), last = own[own.length - 1]
  if (!last) notFound()
  const devChild = devChildOf(searchParams.child)
  const whole = own.find(c => String(c.dayInUnit) === searchParams.day)
  // ?story=1: 오늘의 책에 보는 이야기가 있는 날로 본다(M5 — 뜻 장면 0 · 유닛 마침 짧은 판)
  const story = searchParams.story === '1' ? WATCH_STORIES[0].bookId : undefined
  if (whole) {
    // 정규 순서로 전날까지 마친 경우. 실제 앱과 같은 판정으로, 마지막 활동을 마친 다음에만 권한다.
    const previous = courses.slice(0, courses.indexOf(whole)).map(c => c.id)
    const gate = gateOffered(units, previous, whole.id)
    const initialProgress = searchParams.resume === 'book' ? Math.max(0, whole.activities.findIndex(a => a.kind === 'book')) : /^\d+$/.test(searchParams.resume ?? '') ? Math.min(Number(searchParams.resume), whole.activities.length - 1) : 0
    return <PlayDayDev motion={searchParams.motion !== 'off'} course={whole} storyBookId={story} gate={gate} initialProgress={initialProgress} devChild={devChild} />
  }
  const listens = own.flatMap(c => c.activities).filter(a => a.kind === 'listen').slice(0, 2)
  return <PlayDayDev motion={searchParams.motion !== 'off'} course={{ ...last, activities: listens }} storyBookId={story} devChild={devChild} />
}
