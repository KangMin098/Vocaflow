// apps/web/src/app/kids/_data/load-course.ts
import 'server-only'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createClient } from '@/lib/supabase/server'
import { activityWords, courseAssets, isCourseReady, isKidsAsset, type KidsAvailability, type KidsCourse } from '@/components/kids/contracts'
import { KIDS_COURSES } from './catalog'

type Rows = { data: { word: string; kid_safe?: boolean | null }[] | null; error: unknown }
export interface KidsDictionarySource {
  from(table: 'dictionary_kid_core' | 'shared_dictionary'): {
    select(columns: string): {
      eq(column: string, value: number | boolean): {
        in(column: string, values: string[]): PromiseLike<Rows>
      }
    }
  }
}

/** Both query-side restriction and result-side assertion are intentional. NULL is not approved. */
export async function selectSafeCourse(source: KidsDictionarySource, courses: readonly KidsCourse[]): Promise<KidsAvailability> {
  if (courses.length === 0) return { course: null, reason: 'content_pending' }
  const candidates = [...new Set(courses.flatMap(course => course.activities.flatMap(activityWords).map(word => word.word)))]
  try {
    const core = await source.from('dictionary_kid_core').select('word').eq('kid_v_level', 0).in('word', candidates)
    if (core.error || !core.data) return { course: null, reason: 'source_unavailable' }
    const dictionary = await source.from('shared_dictionary').select('word, kid_safe').eq('kid_safe', true).in('word', core.data.map(row => row.word))
    if (dictionary.error || !dictionary.data) return { course: null, reason: 'source_unavailable' }
    const coreWords = new Set(core.data.map(row => row.word))
    const safeWords = new Set(dictionary.data.filter(row => row.kid_safe === true && coreWords.has(row.word)).map(row => row.word))
    const course = courses.find(candidate => isCourseReady(candidate, safeWords)) ?? null
    return { course, reason: course ? 'ready' : 'content_pending' }
  } catch {
    return { course: null, reason: 'source_unavailable' }
  }
}

export async function loadKidsCourse(): Promise<KidsAvailability> {
  if (KIDS_COURSES.length === 0) return { course: null, reason: 'content_pending' }
  try {
    const withMedia = KIDS_COURSES.filter(course => courseAssets(course).every(asset => isKidsAsset(asset) && existsSync(join(process.cwd(), 'public', asset))))
    return await selectSafeCourse(await createClient() as unknown as KidsDictionarySource, withMedia)
  } catch {
    return { course: null, reason: 'source_unavailable' }
  }
}
