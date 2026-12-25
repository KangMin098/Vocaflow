// apps/web/src/app/dev/play-day/page.tsx
// 하루 흐름에 끼운 톱니문·유닛 깃발 개발 화면 — 앱의 진짜 코스 화면(PlayCourseView)에 가짜 저장을 물려 돌린다. 프로덕션 404.
// ?unit=<섬 1 유닛 id> · ?motion=off(움직임 끔) · 듣고 고르기 둘만 남긴 짧은 마지막 날이다. 아이 기록·DB 를 건드리지 않는다.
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

import { PlayDayDev } from './day'

export const dynamic = 'force-dynamic'

export default function Page({ searchParams }: { searchParams: { unit?: string; motion?: string } }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { courses } = buildIslandOne(), unit = searchParams.unit ?? 'my-room'
  const own = courses.filter(c => c.unitId === unit), last = own[own.length - 1]
  if (!last) notFound()
  const listens = own.flatMap(c => c.activities).filter(a => a.kind === 'listen').slice(0, 2)
  return <PlayDayDev motion={searchParams.motion !== 'off'} course={{ ...last, activities: listens }} />
}
