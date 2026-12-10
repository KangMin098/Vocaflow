// apps/web/src/app/api/play/v1/course/route.ts
// 패드 앱 코스 스냅샷: 웹 /kids/course 와 같은 loadPlayCourse 결과. redirect 는 앱 셸이 화면 이동으로 처리한다.
import { loadPlayCourse } from '@/app/kids/_data/course-view'
import { handleSnapshot, preflight } from '@/lib/play-api/handler'
import { playApiDeps } from '../_deps'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return handleSnapshot(request, playApiDeps, () => loadPlayCourse())
}

export function OPTIONS(request: Request) { return preflight(request) }
