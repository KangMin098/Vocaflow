// apps/web/src/app/kids/course/page.tsx
// Play 코스(웹 입구): 화면 선택은 loadPlayCourse, 동작은 서버 액션 포트. 패드 앱은 같은 스냅샷·화면을 HTTP 포트로 쓴다.
import { redirect } from 'next/navigation'
import { PlayCourseView } from '@/components/kids/PlayCourseView'
import { loadPlayCourse } from '../_data/course-view'
import { serverActionPort } from '../_data/port'

export default async function KidsCoursePage() {
  const data = await loadPlayCourse()
  if (data.view === 'redirect') redirect(data.to)
  return <PlayCourseView key={'key' in data ? data.key : null} data={data} port={serverActionPort} />
}
