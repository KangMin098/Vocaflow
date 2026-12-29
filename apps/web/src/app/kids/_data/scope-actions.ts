// apps/web/src/app/kids/_data/scope-actions.ts
'use server'
// 보호자 화면의 범위 안내(PLAY_SCOPE_KR_DESIGN §3.3 · §6 · §8) — 읽는 책의 단계·학교 낱말 덮음·열린 바다·「다음 앱을 해 볼 때」·들고 갈 것.
// 모두 실제 기록에서만 계산한다. 근거가 모자라면 null(「아직 재지 않음」). 나이·학년을 아이에게 묻지 않는다.
import { guardianClient, ownedChild, UUID } from './profiles'
import { requireGuardianGrant } from './guardian-grant'
import { guideMomentsStore } from './guide-moments-store'
import { finishedBookIds, finishedRead } from '@/lib/play-content/guide-moments'
import type { PlayStage, EndPointReading } from '@/lib/play-content/stages'
import { carryOver, nextAppVerdict, openSeaState, readingStages, schoolWordCoverage, SCHOOL_WORDS, type CarryOver, type NextAppVerdict, type OpenSeaState, type ReadingStage } from '@/lib/play-content/scope'

export interface GuardianScopeReport {
  /** 읽는 책의 단계 — 끝까지 읽은 책 읽기 기록에서(근거 모자라면 null). 책 단계(StoryWeaver)는 계약에 칸이 오기 전까지 null. */
  reading: { stage: ReadingStage; storyLevel: number | null }[] | null
  /** 학교 낱말 덮음 — 지금 기억하는 낱말에서(근거 모자라면 null) */
  school: { known: number; total: number; share: number } | null
  openSea: OpenSeaState
  nextApp: NextAppVerdict
  /** 보호자가 넣은 학년(0=미취학) — 없으면 null */
  schoolGrade: number | null
  /** 내 책장에서 다시 읽은 횟수(끝까지 읽은 것만) — 스스로 근거와 따로 센다 */
  rereads: number
  /** 지금 구간(PLAY_METHOD_ALIGNMENT_DESIGN §3.1) — 지금 유닛의 섬에서. 모르면 null */
  stage?: PlayStage | null
  /** 끝 지점 읽기(§3.1) — 책마다 질문 3개의 첫 응답 기록 원천이 오기 전까지 null(「아직 재지 않음」) */
  endPoint?: EndPointReading | null
}

async function owned(childId: string) {
  if (!UUID.test(childId)) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  return { db, guardianId, store: guideMomentsStore(db, guardianId) }
}

export async function loadGuardianScope(childId: string, now = new Date()): Promise<GuardianScopeReport> {
  const { db, guardianId, store } = await owned(childId)
  const rows = await store.list(childId)
  // 학년은 보호자가 넣은 값만(없으면 판정하지 않음)
  const { data: profile } = await db.from('kids_child_profiles').select('school_grade').eq('id', childId).eq('guardian_id', guardianId).maybeSingle()
  const grade = Number.isInteger(profile?.school_grade) ? (profile!.school_grade as number) : null
  // 책 단계는 그 책 묶음의 level(1~6)에서 — 못 읽으면 null
  const { loadGuideBooks } = await import('./guide-server')
  const levels = new Map((await loadGuideBooks(childId, now).catch(() => [])).map(book => [book.id, book.level] as const))
  const done = rows.filter(row => finishedRead(row.moments))
  const finished = done.map(row => ({ bookId: row.bookId, readMode: row.moments.readMode, storyLevel: levels.get(row.bookId) ?? null }))
  const stages = readingStages(finished)
  const { loadPlayGrowth } = await import('./word-memory-server')
  const growth = await loadPlayGrowth(childId, now).catch(() => null)
  const school = growth ? schoolWordCoverage(SCHOOL_WORDS, growth.knownWords ?? []) : null
  // 지금 구간 — 커리큘럼을 읽지 못하면 null(보호자 화면은 그대로 연다)
  const { kidsCurriculumContext } = await import('./curriculum-server')
  const { currentStage } = await import('./day-plan-server')
  const stage = await kidsCurriculumContext(childId, now).then(context => currentStage(context.state.unitId, context.catalog.islands)).catch(() => null)
  return {
    reading: stages,
    stage,
    endPoint: null,
    schoolGrade: grade,
    rereads: done.filter(row => row.moments.reread).length,
    school,
    // 열린 바다 책은 어드민 계약(쓰임 판정 열린 바다 열)이 오기 전까지 0 — 닫힌 표시
    openSea: openSeaState(0),
    // 섬 6 완료·읽기 권유 통과는 아직 기록 원천이 없어 false — 학년만으로 「권유」가 나오지 않는다
    nextApp: nextAppVerdict({ schoolGrade: grade, finishedIsland6: false, readingSuggestPassed: false }),
  }
}

/** 들고 갈 것(§6.2) — 다음 앱이 시작 수준을 정할 재료. 지금은 내보내기만(받는 곳 없음). */
export async function exportPlayCarryOver(childId: string, now = new Date()): Promise<CarryOver> {
  const { store, guardianId } = await owned(childId)
  // 기록 내보내기 — 보호자 재확인 권한(R64 검수 01)
  await requireGuardianGrant(guardianId)
  const rows = await store.list(childId)
  const { loadPlayGrowth } = await import('./word-memory-server')
  const growth = await loadPlayGrowth(childId, now).catch(() => null)
  const stairs = growth?.stairs
  return carryOver({
    words: (growth?.learnedWords ?? []).map(word => ({ word, stability: null, lastAt: null })),
    finishedBookIds: finishedBookIds(rows),
    stairs: { listen: stairs?.listen.stair ?? 0, read: stairs?.read.stair ?? 0, speak: stairs?.speak.stair ?? 0, write: stairs?.write.stair ?? 0 },
  })
}

/** 보호자가 학년을 넣거나 지운다(null). 자기 아이만 — DB 함수가 소유를 다시 확인한다. */
export async function saveChildGrade(childId: string, grade: number | null): Promise<void> {
  if (grade !== null && (!Number.isInteger(grade) || grade < 0 || grade > 12)) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await owned(childId)
  await requireGuardianGrant(guardianId)
  const { error } = await db.rpc('set_kids_child_grade', { p_child: childId, p_grade: grade })
  if (error) throw new Error('학년을 저장하지 못했어요.')
}
