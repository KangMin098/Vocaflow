// apps/web/src/app/kids/_data/review-actions.ts
'use server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { guardianClient, ownedChild } from './profiles'
import { readPlayWordEvidence } from './word-memory-server'
import { reviewChoiceCount, reviewWords } from './word-memory'
import { playBundlesEnabled } from './bundle-server'

const WORD = /^[a-z][a-z' -]{0,39}$/

/**
 * 다시 만나기 첫 응답 하나를 기록한다. 정답은 서버가 판정한다.
 * 보기 수(choice_count)는 클라이언트 값이 아니라 같은 기억 상태로 서버가 다시 계산해 남긴다(증거 판정에는 쓰지 않는다).
 * 받는 조건: 보호자 로그인 + 소유 아이 + 지금 다시 만날 낱말 + 이 아이가 만난 낱말 중 선택 + 같은 날 같은 낱말 1회.
 */
export async function submitPlayReview(childId: string, word: string, choice: string): Promise<{ correct: boolean }> {
  if (!playBundlesEnabled()) throw new Error('다시 만나기를 쓸 수 없습니다.')
  if (!WORD.test(word) || !WORD.test(choice)) throw new Error('응답을 확인하지 못했습니다.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const now = new Date()
  const { evidence, words } = await readPlayWordEvidence(db, guardianId, childId)
  const memory = reviewWords(evidence, now, 2).find(item => item.word === word)
  if (!memory || !words.has(choice)) throw new Error('지금 다시 만날 낱말이 아닙니다.')
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const today = await db.from('play_review_receipts').select('id').eq('child_id', childId).eq('guardian_id', guardianId).eq('word', word).gte('created_at', dayStart.toISOString()).limit(1)
  if (today.error) throw new Error('응답을 저장하지 못했습니다.')
  if (today.data?.length) throw new Error('오늘은 이미 만났어요.')
  const correct = choice === word
  // 보호자 인증·소유·대상 검증을 마친 뒤의 제한된 쓰기(authenticated 에는 INSERT 권한이 없다).
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.from('play_review_receipts').insert({ child_id: childId, guardian_id: guardianId, word, choice, correct, choice_count: reviewChoiceCount(memory) })
  if (error) throw new Error('응답을 저장하지 못했습니다.')
  return { correct }
}

/** 하루에 받는 「다시 떠올리기」 영수증 상한(동료·박물관·계절 무대 합). 같은 낱말은 하루 1회(다시 만나기와 같은 표·같은 규칙). */
const RECALL_DAILY_LIMIT = 20

/**
 * 놀이 속 「다시 떠올리기」 첫 응답 하나를 다시 만나기와 같은 증거로 남긴다(동료 「Remember ___?」·박물관 되살리기·계절 무대 낱말).
 * 다시 만나기(submitPlayReview)는 오늘의 두 낱말만 받지만, 이 입구는 이 아이가 이미 만난 낱말이면 받는다 — 희미해진 낱말을 놀이 속에서 다시 꺼내는 것이 목적이다.
 * 정답은 서버가 판정한다(choice === word). 보기 수는 화면이 보인 수를 2~4로 묶어 남긴다(증거 판정에는 쓰지 않는다).
 * 받는 조건: 보호자 로그인 + 소유 아이 + 만난 낱말 + 만난 낱말 중 선택 + 같은 날 같은 낱말 1회 + 하루 상한.
 */
export async function submitPlayRecall(childId: string, word: string, choice: string, shown: number): Promise<{ correct: boolean }> {
  if (!playBundlesEnabled()) throw new Error('다시 떠올리기를 쓸 수 없습니다.')
  if (!WORD.test(word) || !WORD.test(choice) || !Number.isFinite(shown)) throw new Error('응답을 확인하지 못했습니다.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const now = new Date()
  const { evidence, words } = await readPlayWordEvidence(db, guardianId, childId)
  if (!words.has(word) || !words.has(choice) || !evidence.some(item => item.word === word)) throw new Error('아직 만나지 않은 낱말입니다.')
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const today = await db.from('play_review_receipts').select('word').eq('child_id', childId).eq('guardian_id', guardianId).gte('created_at', dayStart.toISOString()).limit(RECALL_DAILY_LIMIT + 2)
  if (today.error) throw new Error('응답을 저장하지 못했습니다.')
  if (today.data?.some(row => row.word === word)) throw new Error('오늘은 이미 만났어요.')
  if ((today.data?.length ?? 0) >= RECALL_DAILY_LIMIT) throw new Error('오늘은 충분히 떠올렸어요.')
  const correct = choice === word
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.from('play_review_receipts').insert({ child_id: childId, guardian_id: guardianId, word, choice, correct, choice_count: Math.min(4, Math.max(2, Math.floor(shown))) })
  if (error) throw new Error('응답을 저장하지 못했습니다.')
  return { correct }
}
