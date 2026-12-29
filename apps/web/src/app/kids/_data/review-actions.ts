// apps/web/src/app/kids/_data/review-actions.ts
'use server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { guardianClient, ownedChild } from './profiles'
import { readPlayWordEvidence, sceneDueBooks, SCENE_CHOICE } from './word-memory-server'
import { seededReview } from './start-finder-server'
import { loadPlacementSeed } from './start-finder-server'
import { loadMetScenes } from './guide-server'
import { metReviewDue, REVIEW_DAILY_MAX, reviewChoiceCount, reviewWords } from './word-memory'
import { guideMomentsStore } from './guide-moments-store'
import { guideMetReview } from '@/lib/play-content/guide-moments'
import { playBundlesEnabled } from './bundle-server'

const WORD = /^[a-z][a-z' -]{0,39}$/

/**
 * 다시 만나기 첫 응답 하나를 기록한다. 정답은 서버가 판정한다.
 * 보기 수(choice_count)는 클라이언트 값이 아니라 같은 기억 상태로 서버가 다시 계산해 남긴다(증거 판정에는 쓰지 않는다).
 * 받는 조건: 보호자 로그인 + 소유 아이 + 지금 다시 만날 낱말 + 이 아이가 만난 낱말 중 선택 + 같은 날 같은 낱말 1회.
 * scene(0|1)이 있으면 장면으로 다시 만나기(S5): 그림 낱말이 없는 미리 만난 낱말을 두 장면 중 하나로 고른다.
 * 정답 자리는 서버가 꾸러미 쪽으로 다시 계산한다(loadMetScenes). choice 는 무시하고 scene-yes/scene-no 로 남긴다.
 */
export async function submitPlayReview(childId: string, word: string, choice: string, scene?: number): Promise<{ correct: boolean }> {
  if (!playBundlesEnabled()) throw new Error('다시 만나기를 쓸 수 없습니다.')
  if (!WORD.test(word) || (scene === undefined && !WORD.test(choice)) || (scene !== undefined && scene !== 0 && scene !== 1)) throw new Error('응답을 확인하지 못했습니다.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const now = new Date()
  const { evidence, sceneEvidence, words } = await readPlayWordEvidence(db, guardianId, childId)
  if (scene !== undefined) {
    const rows = await guideMomentsStore(db, guardianId).list(childId)
    const bookId = sceneDueBooks(rows, sceneEvidence, words, now, 100).get(word)
    const item = bookId ? (await loadMetScenes(childId, new Map([[word, bookId]])))[0] : undefined
    if (!item) throw new Error('지금 다시 만날 낱말이 아닙니다.')
    return recordReview(db, guardianId, childId, word, scene === item.answer ? SCENE_CHOICE.yes : SCENE_CHOICE.no, scene === item.answer, 2, now)
  }
  // 화면과 같은 묶음(밀린 수에 따라 2~8개)으로 판정한다 — 고정 2개면 3번째 낱말부터 거절된다.
  const memory = reviewWords(evidence, now).find(item => item.word === word)
  // 미리 만난 낱말(3권 이상, S5)의 첫 다시 만나기 — 아직 기억 증거가 없어 reviewWords 에 없다. 화면과 같은 조건(metReviewDue)으로 받는다.
  const metFirst = !memory && metReviewDue(guideMetReview(await guideMomentsStore(db, guardianId).list(childId).catch(() => [])), evidence, new Set(words.keys()), now, REVIEW_DAILY_MAX).includes(word)
  // 시작 정하기로 건너뛴 섬 낱말(M7 17) — 화면과 같은 계산(seededReview)으로 첫 다시 만나기를 받는다. 보기는 건너뛴 섬 그림에서도 온다.
  const placement = await loadPlacementSeed(db, guardianId, childId)
  const seedFirst = !memory && !metFirst && seededReview(placement, evidence, words, now, REVIEW_DAILY_MAX).some(item => item.word === word)
  if ((!memory && !metFirst && !seedFirst) || !(words.has(choice) || placement.words.has(choice.toLowerCase()))) throw new Error('지금 다시 만날 낱말이 아닙니다.')
  return recordReview(db, guardianId, childId, word, choice, choice === word, memory ? reviewChoiceCount(memory) : 2, now)
}

/** 같은 한국 날짜 같은 낱말 1회 확인 뒤 기록(보호자 인증·소유·대상 검증을 마친 뒤의 제한된 쓰기 — authenticated 에는 INSERT 권한이 없다). */
async function recordReview(db: SupabaseClient, guardianId: string, childId: string, word: string, choice: string, correct: boolean, choiceCount: number, now: Date): Promise<{ correct: boolean }> {
  const today = await db.from('play_review_receipts').select('id').eq('child_id', childId).eq('guardian_id', guardianId).eq('word', word).gte('created_at', kstDayStart(now).toISOString()).limit(1)
  if (today.error) throw new Error('응답을 저장하지 못했습니다.')
  if (today.data?.length) throw new Error('오늘은 이미 만났어요.')
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.from('play_review_receipts').insert({ child_id: childId, guardian_id: guardianId, word, choice, correct, choice_count: choiceCount })
  if (error) throw new Error('응답을 저장하지 못했습니다.')
  return { correct }
}

/** 하루에 받는 「다시 떠올리기」 영수증 상한(동료·박물관·정원·엽서·계절 무대 합). 같은 낱말은 하루 1회(다시 만나기와 같은 표·같은 규칙). */
// 떠올리기 20개 + 다시 만나기 하루 묶음(같은 영수증 표를 함께 센다) — 다시 만나기가 늘어도 떠올리기 몫이 줄지 않게.
const RECALL_DAILY_LIMIT = 20 + REVIEW_DAILY_MAX
/** 하루 경계 = 한국 시간 0시(성장 계산의 날짜와 같게 — UTC 0시면 한국 오전 9시에 하루가 바뀐다). */
const KST_OFFSET_MS = 9 * 3600000

/** now 가 속한 한국 날짜의 0시(UTC 시각으로). */
function kstDayStart(now: Date): Date {
  const local = new Date(now.getTime() + KST_OFFSET_MS)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - KST_OFFSET_MS)
}

/**
 * 놀이 속 「다시 떠올리기」 첫 응답 하나를 다시 만나기와 같은 증거로 남긴다(동료 「Remember ___?」·박물관 되살리기·정원 팻말·엽서·계절 무대).
 * 다시 만나기(submitPlayReview)는 오늘의 두 낱말만 받지만, 이 입구는 이 아이가 이미 만난(증거가 있는) 낱말이면 받는다.
 * 고른 답은 화면이 보인 보기(options, 2~4개, 정답 포함) 안에 있으면 받는다 — 아직 만나지 않은 낱말을 고른 오답도 「틀림」으로 남겨야
 * 맞힌 답만 쌓이는 쏠림(기억 낱말 부풀림)이 생기지 않는다. 정답은 서버가 판정한다(choice === word).
 * 받는 조건: 보호자 로그인 + 소유 아이 + 만난 낱말 + 보기 안의 선택 + 같은 한국 날짜 같은 낱말 1회 + 하루 상한.
 */
export async function submitPlayRecall(childId: string, word: string, choice: string, options: string[]): Promise<{ correct: boolean }> {
  if (!playBundlesEnabled()) throw new Error('다시 떠올리기를 쓸 수 없습니다.')
  const shown = Array.isArray(options) ? [...new Set(options)] : []
  if (!WORD.test(word) || !WORD.test(choice) || shown.length < 2 || shown.length > 4 || !shown.every(option => typeof option === 'string' && WORD.test(option))
    || !shown.includes(word) || !shown.includes(choice)) throw new Error('응답을 확인하지 못했습니다.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const now = new Date()
  const { evidence, words } = await readPlayWordEvidence(db, guardianId, childId)
  if (!words.has(word) || !evidence.some(item => item.word === word)) throw new Error('아직 만나지 않은 낱말입니다.')
  const today = await db.from('play_review_receipts').select('word').eq('child_id', childId).eq('guardian_id', guardianId).gte('created_at', kstDayStart(now).toISOString()).limit(RECALL_DAILY_LIMIT + 2)
  if (today.error) throw new Error('응답을 저장하지 못했습니다.')
  if (today.data?.some(row => row.word === word)) throw new Error('오늘은 이미 만났어요.')
  if ((today.data?.length ?? 0) >= RECALL_DAILY_LIMIT) throw new Error('오늘은 충분히 떠올렸어요.')
  const correct = choice === word
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.from('play_review_receipts').insert({ child_id: childId, guardian_id: guardianId, word, choice, correct, choice_count: shown.length })
  if (error) throw new Error('응답을 저장하지 못했습니다.')
  return { correct }
}
