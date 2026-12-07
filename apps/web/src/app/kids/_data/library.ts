// apps/web/src/app/kids/_data/library.ts
import 'server-only'
import type { PlayLibraryBook } from '@/components/kids/PlayLibrary'
import type { KidsCurriculumState } from './curriculum'
import { loadKidsCourses } from './load-course'
import { kidsBookIdentity } from './rewards'

/** Input is the owner-validated server curriculum, never a client request list. */
export async function loadKidsLibrary(state: KidsCurriculumState): Promise<PlayLibraryBook[]> {
  if (state.status === 'unavailable') return []
  const ids = [...new Set([...state.completedCourseIds, ...(state.courseId ? [state.courseId] : [])])]
  const courses = await loadKidsCourses(ids)
  const seen = new Set<string>()
  return courses.flatMap(course => {
    const activity = course.activities.find(item => item.kind === 'book')
    const identity = kidsBookIdentity(course).bookId
    if (activity?.kind !== 'book' || seen.has(identity)) return []
    seen.add(identity)
    // The first eligible course is a stable binding while later days reuse this book.
    return [{ courseId: course.id, revision: course.revision, activity }]
  })
}
