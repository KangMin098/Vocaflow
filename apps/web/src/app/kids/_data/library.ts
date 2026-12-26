// apps/web/src/app/kids/_data/library.ts
import 'server-only'
import type { PlayLibraryBook } from '@/components/kids/PlayLibrary'
import type { KidsCurriculumState } from './curriculum'
import { loadKidsCourses } from './load-course'
import { kidsBookIdentity } from './rewards'
import { loadPlayCatalog, playBundlesEnabled } from './bundle-server'

/** Input is the owner-validated server curriculum, never a client request list. */
export async function loadKidsLibrary(state: KidsCurriculumState, childId?: string): Promise<PlayLibraryBook[]> {
  if (state.status === 'unavailable') return []
  const ids = playBundlesEnabled() ? (await loadPlayCatalog(childId)).courses.map(course => course.id) : [...new Set([...state.completedCourseIds, ...(state.courseId ? [state.courseId] : [])])]
  const courses = await loadKidsCourses(ids, state.courseRevisions ? new Map(Object.entries(state.courseRevisions)) : undefined, childId)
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
