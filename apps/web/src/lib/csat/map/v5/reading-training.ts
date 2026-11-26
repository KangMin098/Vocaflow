// apps/web/src/lib/csat/map/v5/reading-training.ts
// Display-only reading prescription. Never changes a cell, grade, plan or achievement.
import type { ItemAnswer } from '@/lib/csat/attempts/item-answer'
import { toItemSlug } from '@/lib/csat/item-slug'
import { itemMapReturnHref, withMapReturn } from '@/lib/csat/map-return'
import type { CellOffer, LessonRow } from './bank'
import type { CellId } from './definition'

export interface InsertTraining {
  cell: CellId
  source: { itemRef: string; sessionId: string; no: number; facts: string[] }
  book: { id: string; title: string; lesson: LessonRow | null } | null
  independent: { slug: string; label: string } | null
  outcome: 'collecting' | 'evidence_missing' | 'retry_judgment' | 'applied'
  observed: string[]
  unavailable: string | null
  nextCell: CellId | null
  repair?: { bookId: string; title: string; lesson: LessonRow; reason: string } | null
  recheck?: { slug: string; label: string; dueAt: string } | null
  recheckResult?: { correct: boolean; evidenceMatch: boolean | null } | null
}

export function applicationOutcome(answers: readonly ItemAnswer[], source: string): InsertTraining['outcome'] {
  const first = answers.filter(a => a.src === source && a.phase === 'transfer').sort((a,b) => a.answeredAt.localeCompare(b.answeredAt))[0]
  if (!first) return 'collecting'
  if (!first.isCorrect) return 'retry_judgment'
  return first.evidenceMatch === true ? 'applied' : 'evidence_missing'
}

export function trainingItemHref(training: InsertTraining, kind: 'source' | 'independent', book = training.book?.id): string | null {
  if(kind==='independent'&&training.outcome!=='collecting')return null
  const source = toItemSlug(training.source.itemRef)
  const path = kind === 'source'
    ? `/csat/item/${source}?dx=${encodeURIComponent(training.source.sessionId)}`
    : training.independent ? `/csat/item/${training.independent.slug}?check=1&phase=transfer&src=${encodeURIComponent(source)}` : null
  return path ? withMapReturn(path, { mapOrigin:'goal', goalCell:training.cell, goalBook:book }) : null
}

export function trainingMapHref(training?: InsertTraining | null, book = training?.book?.id): string {
  return training ? itemMapReturnHref({mapOrigin:'goal',goalCell:training.cell,goalBook:book},toItemSlug(training.source.itemRef)) : '/csat/goal'
}

export function trainingLessonHref(training: InsertTraining, repair = false): string | null {
  const book = repair ? training.repair?.bookId : training.book?.id
  const lesson = repair ? training.repair?.lesson : training.book?.lesson
  return book && lesson && !lesson.closed ? `/csat/goal/lesson/${book}/${lesson.lessonId}` : null
}

export function trainingRecheckHref(training: InsertTraining): string | null {
  if(!training.recheck)return null
  const path=`/csat/item/${training.recheck.slug}?check=1&phase=delayed&src=${encodeURIComponent(toItemSlug(training.source.itemRef))}`
  return withMapReturn(path,{mapOrigin:'goal',goalCell:training.cell,goalBook:training.repair?.bookId??training.book?.id})
}

/** Differences are supplied metadata, never inferred pedagogical superiority. */
export function insertBookReason(offer: Pick<CellOffer,'itemTypes'|'units'|'lessonsPerUnit'|'lessonMinutes'|'fit'>, lesson?: LessonRow | null): string | null {
  if (!offer.itemTypes?.includes('insert')) return null
  const unit = lesson ? `${lesson.unitNo}단원 ${lesson.lessonNo}꼭지` : `등록된 ${offer.units * offer.lessonsPerUnit}꼭지`
  return `${unit}에서 삽입 위치를 고르고 앞뒤 문장을 이어 읽어요. 제출 뒤 확인된 정답 위치와 근거를 대조해요.${lesson ? ` 이 꼭지는 실제 ${lesson.items}문항이에요.` : ''} ${offer.fit === 'exact' ? '이 자리의 추정 난도에 맞춘 교재예요.' : '난도 차이는 아래 맞춤 안내를 확인해요.'} 같은 유형의 다른 교재와 우열이 확인된 것은 아니에요.`
}

export const OUTCOME_COPY: Record<InsertTraining['outcome'], { title:string; body:string }> = {
  collecting:{title:'근거를 모으는 중이에요',body:'삽입 오답만으로 뒤 연결을 놓쳤다고 단정하지 않아요. 앞 연결·뒤 연결·문장 뜻 중 어디서 막혔는지 실제 문장과 대조해요.'},
  evidence_missing:{title:'답은 맞았지만 판단 근거는 아직 확인 전이에요',body:'근거를 고르지 않았거나 검증된 근거와 맞지 않았어요. 이 문항으로 판단을 익혔다고 보지 않고, 근거를 대조하는 연습으로 돌아가요.'},
  retry_judgment:{title:'같은 판단을 다시 살펴봐요',body:'새 기출에서 아직 맞히지 못했어요. 같은 교재를 무조건 더 하기 전에 앞뒤 연결을 대조해요. 문장 뜻이 흐리면 어휘·문장 해석 확인도 함께 살펴요.'},
  applied:{title:'이 새 문항에서는 혼자 적용했어요',body:'첫 독립 답과 선택한 근거가 모두 맞았어요. 유지와 목표 도달은 별도예요. 다음 시험 응답지와 기존 2주 점검으로 다시 확인해요.'},
}
