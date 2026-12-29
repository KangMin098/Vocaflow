// apps/web/src/lib/play-factory/model.ts
import type { KidsActivity, KidsCourse, KidsUnit } from '@/components/kids/contracts'
import { activityWords, courseAssets, quizAssets, isCourseReady, isQuizReady } from '@/components/kids/contracts'
import type { AuthoredKidsQuiz } from '@/app/kids/_data/quiz-catalog'
import type { PlaySourceRef } from './platform-sources'

export interface PlayAgeBandReview { decision: 'approved' | 'rejected'; ageBand: 'kids'; subjectHash: string; notes: string; reviewerId: string; sourceRevision: number }
export interface PlayRejectedQualityReview { decision: 'rejected'; model: 'codex' | 'claude'; subjectHash: string; notes: string; reviewerId: string; sourceRevision: number }
export interface PlayUnitSpec { id: string; title: string; islandId: string; levelId: string; levelOrder: number; vLevel: 0; sourceUnitId: string; words: string[]; sourceRefs?: PlaySourceRef[]; platformReview?: { ageBand?: PlayAgeBandReview; quality?: PlayRejectedQualityReview }; dayPlans?: { objective: string; activities: KidsActivity[] }[]; quizQuestions?: AuthoredKidsQuiz['questions'] }
export interface FactoryManifest {
  schemaVersion: 1; id: string; revision: string
  islands: { id: string; title: string; vLevel: 0 | 1 | 2; levels: { id: string; title: string; order: number; vLevel: 0 | 1 | 2; unitIds: string[] }[] }[]
  units: KidsUnit[]; courses: KidsCourse[]; quizzes: AuthoredKidsQuiz[]
  sourceRefs?: (PlaySourceRef & { unitId: string })[]
}
export interface FactorySource { units: readonly KidsUnit[]; courses: readonly KidsCourse[]; quizzes: readonly AuthoredKidsQuiz[] }
export const PLAY_ART_STYLE = 'Original Pip guide: coral-pink axolotl explorer with a shell hat and a small compass; preserve the owned /kids/pip-guide.png character reference. Rounded handmade felt/clay and paper texture, warm cream ground, clear isolated object silhouettes and gentle shadows; no lettering, commercial characters or borrowed artwork.'
/** 섬 이름 — 정본은 curriculum-plan.ts 의 ISLAND_META(CURRICULUM_ISLANDS) 제목이다(model.test 가 같음을 고정). 화면용 무거운 계획 데이터를 이 모듈에 끌어오지 않으려고 이름만 둔다. */
export const PLAY_ISLAND_TITLES: Readonly<Record<string, string>> = { 'sound-island': '소리 섬', 'letter-island': '글자 섬', 'phonics-island': '파닉스 섬', 'word-island': '낱말 섬', 'sentence-island': '문장 섬', 'story-island': '이야기 섬' }
/** 계획에 없는 섬 식별자는 예전 고정값(소리 섬)을 그대로 둔다 — 이미 조립된 섬 1 꾸러미의 바이트를 바꾸지 않는다. */
export function playIslandTitle(islandId: string): string { return Object.hasOwn(PLAY_ISLAND_TITLES, islandId) ? PLAY_ISLAND_TITLES[islandId] : '소리 섬' }
const slug = /^[a-z][a-z0-9-]{1,79}$/
export function parsePlayUnitSpec(value: unknown): PlayUnitSpec {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('유닛 명세 객체가 필요합니다.')
  const s = value as PlayUnitSpec
  if (![s.id, s.islandId, s.levelId, s.sourceUnitId].every(v => typeof v === 'string' && slug.test(v)) || typeof s.title !== 'string' || !s.title.trim() || s.title.length > 100 || s.vLevel !== 0 || !Number.isInteger(s.levelOrder) || s.levelOrder < 1 || s.levelOrder > 5 || !Array.isArray(s.words) || s.words.length < 2 || s.words.length > 24 || !s.words.every(w => typeof w === 'string' && /^[a-z]+(?:'[a-z]+)?$/.test(w)) || new Set(s.words).size !== s.words.length) throw new Error('식별자·V0·레벨 순서·중복 없는 핵심 낱말을 확인하세요.')
  if (s.dayPlans && (!Array.isArray(s.dayPlans) || s.dayPlans.length !== 5 || s.dayPlans.some(d => !d || typeof d.objective !== 'string' || !d.objective.trim() || d.objective.length > 200 || !Array.isArray(d.activities) || d.activities.length < 5 || d.activities.length > 7))) throw new Error('각각 학습 목적과 활동 5~7개가 있는 5일 명세가 필요합니다.')
  if (s.quizQuestions && (!Array.isArray(s.quizQuestions) || s.quizQuestions.length !== 5)) throw new Error('퀴즈는 5문항입니다.')
  if (s.sourceRefs && (!Array.isArray(s.sourceRefs) || s.sourceRefs.length > 24 || s.sourceRefs.some(r => !r || !['book','word_set','compose','comic','video','worksheet','open_video'].includes(r.kind) || typeof r.id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,179}$/.test(r.id)) || new Set(s.sourceRefs.map(r => `${r.kind}:${r.id}`)).size !== s.sourceRefs.length)) throw new Error('기존 공정의 중복 없는 자산 ID가 필요합니다.')
  return { id: s.id, title: s.title.trim(), islandId: s.islandId, levelId: s.levelId, levelOrder: s.levelOrder, vLevel: 0, sourceUnitId: s.sourceUnitId, words: [...s.words], ...(s.sourceRefs ? { sourceRefs: s.sourceRefs.map(r => ({ kind: r.kind, id: r.id })) } : {}), ...(s.platformReview ? { platformReview: structuredClone(s.platformReview) } : {}), ...(s.dayPlans ? { dayPlans: structuredClone(s.dayPlans) } : {}), ...(s.quizQuestions ? { quizQuestions: structuredClone(s.quizQuestions) } : {}) }
}
export function gatePlayWords(spec: Pick<PlayUnitSpec, 'words'>, core: ReadonlySet<string>, safe: ReadonlySet<string>): void {
  if (spec.words.some(w => !core.has(w) || !safe.has(w))) throw new Error('V0 핵심 사전 및 kid_safe 관문을 통과하지 못한 낱말입니다.')
}
/** Reuses reviewed teaching decisions and files explicitly; this never claims new media generation. */
export function assemblePlayUnit(input: unknown, source: FactorySource): FactoryManifest {
  const spec = parsePlayUnitSpec(input)
  const unit = source.units.find(u => u.id === spec.sourceUnitId)
  const quiz = source.quizzes.find(q => q.unitId === spec.sourceUnitId)
  if (!unit || !quiz || unit.courseIds.length !== 5) throw new Error('검수된 5일 원천 유닛과 퀴즈가 필요합니다.')
  const courses = unit.courseIds.map(id => source.courses.find(c => c.id === id))
  if (courses.some(c => !c)) throw new Error('원천 코스가 누락되었습니다.')
  const planned = sActivities(spec, courses as KidsCourse[])
  const questions = spec.quizQuestions ?? quiz.questions
  const used = new Set([...planned.flatMap(d => d.activities.flatMap(activityWords).map(w => w.word)), ...questions.flatMap(q => q.choices.map(w => w.word))])
  if ([...used].some(w => !spec.words.includes(w)) || spec.words.some(w => !used.has(w))) throw new Error('기존 음성과 퀴즈를 재사용하려면 원천 유닛의 실제 사용 낱말을 빠짐없이 명세해야 합니다.')
  const copies = planned.map((d, i) => ({ ...structuredClone(courses[i]!), id: `${spec.id}-day-${i + 1}`, unitId: spec.id, dayInUnit: i + 1, title: `${spec.title} · ${d.objective}`, activities: d.activities.map((a, j) => ({ ...structuredClone(a), id: `${spec.id}-day-${i + 1}-activity-${j + 1}` })) }))
  const quizId = `${spec.id}-quiz`
  const assembledQuiz = { ...structuredClone(quiz), id: quizId, unitId: spec.id, questions: questions.map((q, i) => ({ ...structuredClone(q), id: `${spec.id}-check-${i + 1}` })) }
  if (copies.some(c => !isCourseReady(c, new Set(spec.words))) || !isQuizReady(assembledQuiz, new Set(spec.words)) || assembledQuiz.questions.some(q => q.choices.filter(w => w.word === q.answer).length !== 1)) throw new Error('활동 계약 또는 퀴즈의 유일 정답 검사를 통과하지 못했습니다.')
  return { schemaVersion: 1, id: spec.id, revision: '1', islands: [{ id: spec.islandId, title: playIslandTitle(spec.islandId), vLevel: 0, levels: [{ id: spec.levelId, title: spec.title, order: spec.levelOrder, vLevel: 0, unitIds: [spec.id] }] }], units: [{ id: spec.id, title: spec.title, courseIds: copies.map(c => c.id), wordIds: spec.words, quizId }], courses: copies, quizzes: [assembledQuiz], ...(spec.sourceRefs?.length ? { sourceRefs: spec.sourceRefs.map(r => ({ ...r, unitId: spec.id })) } : {}) }
}
function sActivities(spec: PlayUnitSpec, courses: KidsCourse[]) { return spec.dayPlans ?? courses.map(c => ({ objective: c.title, activities: c.activities })) }
/** Append a reviewed unit without rewriting the content addresses of in-flight courses. */
export function appendFactoryUnit(base: FactoryManifest, addition: FactoryManifest): FactoryManifest {
  if (addition.units.length !== 1) throw new Error('한 번에 유닛 하나를 조립합니다.')
  const unit = addition.units[0]
  if (base.units.some(u => u.id === unit.id) || addition.courses.some(c => base.courses.some(old => old.id === c.id)) || base.quizzes.some(q => q.id === addition.quizzes[0].id)) throw new Error('이미 발행된 주소입니다. 새 유닛 식별자를 사용하세요.')
  const result = structuredClone(base)
  const island = addition.islands[0], level = island.levels[0]
  let target = result.islands.find(i => i.id === island.id)
  if (!target) { target = { ...island, levels: [] }; result.islands.push(target) }
  let targetLevel = target.levels.find(l => l.id === level.id)
  if (!targetLevel) { targetLevel = { ...level, unitIds: [] }; target.levels.push(targetLevel) }
  targetLevel.unitIds.push(unit.id)
  const byUnit = new Map([...result.units, unit].map(u => [u.id, u]))
  result.units = result.islands.flatMap(i => i.levels.flatMap(l => l.unitIds.map(id => byUnit.get(id)!)))
  const byCourse = new Map([...result.courses, ...addition.courses].map(c => [c.id, c]))
  result.courses = result.units.flatMap(u => u.courseIds.map(id => byCourse.get(id)!))
  result.quizzes.push(...addition.quizzes)
  if (addition.sourceRefs?.length) result.sourceRefs = [...(result.sourceRefs ?? []), ...addition.sourceRefs]
  result.id = `${unit.id}-release`; result.revision = '1'
  // Inserting before an existing course would move a child's saved ordinal.
  if (base.courses.some((c, i) => result.courses[i]?.id !== c.id)) throw new Error('기존 코스 순서를 바꾸는 삽입은 허용하지 않습니다. 마지막 레벨에 이어 붙이세요.')
  return result
}
export function factoryAssets(manifest: FactoryManifest): string[] { return [...new Set([...manifest.courses.flatMap(courseAssets), ...manifest.quizzes.flatMap(quizAssets)])].sort() }
export interface FactoryReview { kind: 'ai_review'; model: string; manifest_sha256: string; checks: { word_picture: boolean; audio: boolean; unique_answers: boolean; child_safety: boolean; character_style: boolean }; notes: string }
export function validateFactoryReview(value: unknown, hash: string): FactoryReview {
  const r = value as FactoryReview
  if (!r || r.kind !== 'ai_review' || r.manifest_sha256 !== hash || typeof r.model !== 'string' || r.model.length < 3 || typeof r.notes !== 'string' || r.notes.length < 20 || !r.checks || ['word_picture', 'audio', 'unique_answers', 'child_safety', 'character_style'].some(k => (r.checks as unknown as Record<string, unknown>)[k] !== true)) throw new Error('현재 꾸러미 해시에 결속된 AI 검수와 다섯 항목의 통과 근거가 필요합니다.')
  return r
}
