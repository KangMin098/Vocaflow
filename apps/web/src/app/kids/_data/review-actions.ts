// apps/web/src/app/kids/_data/review-actions.ts
'use server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { guardianClient, ownedChild } from './profiles'
import { readPlayWordEvidence } from './word-memory-server'
import { reviewWords } from './word-memory'
import { playBundlesEnabled } from './bundle-server'

const WORD = /^[a-z][a-z' -]{0,39}$/

/**
 * 다시 만나기 첫 응답 하나를 기록한다. 정답은 서버가 판정한다.
 * 받는 조건: 보호자 로그인 + 소유 아이 + 지금 다시 만날 낱말 + 이 아이가 만난 낱말 중 선택 + 같은 날 같은 낱말 1회.
 */
export async function submitPlayReview(childId: string, word: string, choice: string): Promise<{ correct: boolean }> {
  if (!playBundlesEnabled()) throw new Error('다시 만나기를 쓸 수 없습니다.')
  if (!WORD.test(word) || !WORD.test(choice)) throw new Error('응답을 확인하지 못했습니다.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const now = new Date()
  const { evidence, words } = await readPlayWordEvidence(db, guardianId, childId)
  if (!reviewWords(evidence, now, 2).some(memory => memory.word === word) || !words.has(choice)) throw new Error('지금 다시 만날 낱말이 아닙니다.')
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const today = await db.from('play_review_receipts').select('id').eq('child_id', childId).eq('guardian_id', guardianId).eq('word', word).gte('created_at', dayStart.toISOString()).limit(1)
  if (today.error) throw new Error('응답을 저장하지 못했습니다.')
  if (today.data?.length) throw new Error('오늘은 이미 만났어요.')
  const correct = choice === word
  // 보호자 인증·소유·대상 검증을 마친 뒤의 제한된 쓰기(authenticated 에는 INSERT 권한이 없다).
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.from('play_review_receipts').insert({ child_id: childId, guardian_id: guardianId, word, choice, correct })
  if (error) throw new Error('응답을 저장하지 못했습니다.')
  return { correct }
}
