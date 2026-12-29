// apps/web/src/app/kids/_data/load-course.ts
import 'server-only'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createClient } from '@/lib/supabase/server'
import { activityWords, isCourseReady, isKidsAsset, isQuizReady, type KidsAvailability, type KidsCourse, type KidsUnitQuiz } from '@/components/kids/contracts'
import { publicKidsQuiz, publicQuizQuestion } from './quiz-catalog'
import { loadPlayCatalog } from './bundle-server'
import { catalogCourse, catalogQuiz } from './bundles'
import { withReadAlong } from './read-along-overlay'
import { courseGateAssets, courseMediaReady, mediaGateOf, mediaPresent, quizGateAssets, type MediaGate } from './media-gate'
import { createAdminClient } from '@/lib/supabase/admin'

/** 따라 읽기 표(service role 전용)는 표시 보강만 — 실패하면 원래 코스 그대로. */
const readAlongSource = async () => createAdminClient()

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

/** 파일 관문: 기본은 모든 소리·그림이 있어야 연다. 개발 채널은 소리 없는 자리를 조용히 두고 연다(그림·형식은 그대로 요구). */
function mediaReady(assets: readonly string[], gate: MediaGate): boolean {
  if (!assets.every(isKidsAsset)) return false
  return courseMediaReady(assets.filter(asset => !mediaPresent(asset, a => existsSync(join(process.cwd(), 'public', a)))), gate)
}

/** Both query-side restriction and result-side assertion are intentional. NULL is not approved. */
export async function selectSafeCourse(source: KidsDictionarySource, courses: readonly KidsCourse[]): Promise<KidsAvailability> {
  const result = await selectSafeCourses(source, courses)
  return { course: result.courses[0] ?? null, reason: result.reason }
}

async function selectSafeCourses(source: KidsDictionarySource, courses: readonly KidsCourse[]): Promise<{ courses: KidsCourse[]; reason: KidsAvailability['reason'] }> {
  if (courses.length === 0) return { courses: [], reason: 'content_pending' }
  const candidates = [...new Set(courses.flatMap(course => course.activities.flatMap(activityWords).map(word => word.word)))]
  try {
    const core = await source.from('dictionary_kid_core').select('word').eq('kid_v_level', 0).in('word', candidates)
    if (core.error || !core.data) return { courses: [], reason: 'source_unavailable' }
    const dictionary = await source.from('shared_dictionary').select('word, kid_safe').eq('kid_safe', true).in('word', core.data.map(row => row.word))
    if (dictionary.error || !dictionary.data) return { courses: [], reason: 'source_unavailable' }
    const coreWords = new Set(core.data.map(row => row.word))
    const safeWords = new Set(dictionary.data.filter(row => row.kid_safe === true && coreWords.has(row.word)).map(row => row.word))
    const ready = courses.filter(candidate => isCourseReady(candidate, safeWords))
    return { courses: ready, reason: ready.length ? 'ready' : 'content_pending' }
  } catch {
    return { courses: [], reason: 'source_unavailable' }
  }
}

/** A shelf uses the same live approval/media gate in two batched dictionary reads. */
export async function loadKidsCourses(courseIds: readonly string[], revisions: ReadonlyMap<string,string> = new Map(), childId?: string): Promise<KidsCourse[]> {
  const requested = new Set(courseIds)
  try {
    const catalog = await loadPlayCatalog(childId)
    const candidates = catalog.courses.filter(course=>requested.has(course.id)).map(course=>catalogCourse(catalog,course.id,revisions.get(course.id))).filter((course):course is KidsCourse=>!!course).filter(course=>mediaReady(courseGateAssets(course),mediaGateOf(catalog.channel)))
    if (!candidates.length) return []
    return await withReadAlong((await selectSafeCourses(await createClient() as unknown as KidsDictionarySource, candidates)).courses, readAlongSource)
  }
  catch { return [] }
}

export async function loadKidsCourse(courseId?: string, revision?: string, childId?: string): Promise<KidsAvailability> {
  if (courseId !== undefined && !courseId) return { course: null, reason: 'content_pending' }
  try {
    const catalog = await loadPlayCatalog(childId)
    const candidates = courseId ? [catalogCourse(catalog, courseId, revision)].filter((course): course is KidsCourse => !!course) : catalog.courses
    const withMedia = candidates.filter(course => mediaReady(courseGateAssets(course), mediaGateOf(catalog.channel)))
    if (withMedia.length === 0) return { course: null, reason: 'content_pending' }
    const result = await selectSafeCourse(await createClient() as unknown as KidsDictionarySource, withMedia)
    return result.course ? { ...result, course: (await withReadAlong([result.course], readAlongSource))[0] } : result
  } catch {
    return { course: null, reason: 'source_unavailable' }
  }
}

type QuizAvailability = { quiz: KidsUnitQuiz | null; reason: KidsAvailability['reason'] }

export async function selectSafeQuiz(source: KidsDictionarySource, quiz: KidsUnitQuiz): Promise<QuizAvailability> {
  const candidates = [...new Set(quiz.questions.flatMap(question => [...question.choices, ...(question.target ? [question.target] : [])].map(word => word.word)))]
  try {
    const core = await source.from('dictionary_kid_core').select('word').eq('kid_v_level', 0).in('word', candidates)
    if (core.error || !core.data) return { quiz: null, reason: 'source_unavailable' }
    const dictionary = await source.from('shared_dictionary').select('word, kid_safe').eq('kid_safe', true).in('word', core.data.map(row => row.word))
    if (dictionary.error || !dictionary.data) return { quiz: null, reason: 'source_unavailable' }
    const coreWords = new Set(core.data.map(row => row.word))
    const safeWords = new Set(dictionary.data.filter(row => row.kid_safe === true && coreWords.has(row.word)).map(row => row.word))
    // Explicit projection prevents an authored server question's answer leaking via structural typing.
    const publicQuiz: KidsUnitQuiz = { id: quiz.id, unitId: quiz.unitId, revision: quiz.revision, questions: quiz.questions.map(publicQuizQuestion) }
    return isQuizReady(publicQuiz, safeWords) ? { quiz: publicQuiz, reason: 'ready' } : { quiz: null, reason: 'content_pending' }
  } catch { return { quiz: null, reason: 'source_unavailable' } }
}

export async function loadKidsUnitQuiz(unitId: string, revision?: string, childId?: string): Promise<QuizAvailability> {
  try {
  const catalog = await loadPlayCatalog(childId)
  const authored = catalogQuiz(catalog, unitId, revision)
  if (!authored) return { quiz: null, reason: 'content_pending' }
  const quiz = publicKidsQuiz(authored)
  if (!mediaReady(quizGateAssets(quiz), mediaGateOf(catalog.channel))) return { quiz: null, reason: 'content_pending' }
  return await selectSafeQuiz(await createClient() as unknown as KidsDictionarySource, quiz)
  } catch { return { quiz: null, reason: 'source_unavailable' } }
}
