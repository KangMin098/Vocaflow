// apps/web/src/app/kids/_data/unit-check-actions.ts
'use server'
// 유닛 들머리 확인 저장(server action). 채점은 서버가 한다 — 클라이언트의 정답 판정은 받지 않는다.
// 한 아이·한 유닛에 한 번(UNIQUE child_id,unit_id). 같은 응답의 재전송은 그대로 통과, 다른 응답은 거절한다.
// 결과(맞힌 수)는 아이에게 돌려주지 않는다 — 맞히지 못해도 아무 말 없이 유닛을 시작한다.
import { CURRICULUM_ERROR, kidsCurriculumContext } from './curriculum-server'
import type { QuizAnswer } from './curriculum'
import { loadUnitCheck, readUnitChecks } from './unit-check-server'
import { gradeUnitCheck, sameUnitCheckAnswers } from './unit-check'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { recordUnitCheckByServer } from './server-record-rpc'

const SAVE_ERROR = '응답을 저장하지 못했어요. 같은 응답으로 다시 확인해 주세요.'

export async function submitPlayUnitCheck(childId: string, unitId: string, answers: QuizAnswer[]): Promise<{ saved: true }> {
  const context = await kidsCurriculumContext(childId)
  const rows = await readUnitChecks(context.db, context.guardianId, childId)
  if (rows === null) throw new Error(CURRICULUM_ERROR)
  const prior = rows.find(row => row.unit_id === unitId)
  if (prior) {
    if (!Array.isArray(answers) || !sameUnitCheckAnswers(prior.answers, answers)) throw new Error('이미 저장한 첫 응답은 바꿀 수 없어요.')
    return { saved: true }
  }
  const snapshot = await loadUnitCheck(childId, context)
  if (!snapshot.due || snapshot.due.unitId !== unitId) throw new Error(CURRICULUM_ERROR)
  const grade = gradeUnitCheck(snapshot.due.authored.questions, answers)
  // 승인 ③: 서버 함수(play_record_unit_check)로만 쓴다 — 소유·모양·한 번을 DB 가 강제. 함수가 아직 없는 DB 에서만 지금처럼 직접 쓴다.
  try {
    if (await recordUnitCheckByServer(createAdminClient() as unknown as SupabaseClient, { guardianId: context.guardianId, childId, unitId, answers: grade.answers, firstCorrect: grade.firstCorrect }) === 'saved') return { saved: true }
  } catch {
    throw new Error(SAVE_ERROR)
  }
  const { error } = await context.db.from('play_unit_checks').insert({ child_id: childId, guardian_id: context.guardianId, unit_id: unitId, answers: grade.answers, first_correct: grade.firstCorrect })
  if (error) {
    // 동시에 두 번 보낸 경우(23505) — 저장된 응답과 같으면 통과.
    if (error.code === '23505') {
      const saved = (await readUnitChecks(context.db, context.guardianId, childId))?.find(row => row.unit_id === unitId)
      if (saved && sameUnitCheckAnswers(saved.answers, grade.answers)) return { saved: true }
    }
    throw new Error(SAVE_ERROR)
  }
  return { saved: true }
}
