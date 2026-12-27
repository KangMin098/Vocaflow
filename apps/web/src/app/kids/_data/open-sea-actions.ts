// apps/web/src/app/kids/_data/open-sea-actions.ts
'use server'
// 56차 — 열린 바다 들머리 책장 서버 함수(개발에서만 책이 있다). 보호자 소유 확인 뒤 책장·책 한 권·답 확인만. 기록은 쓰지 않는다
// (읽은 양은 보상에 들어가지 않고, 열린 바다 읽기 기록 모양은 운영 쓰임 판정이 온 뒤 — PLAY_LATER).
import { guardianClient, ownedChild, UUID } from './profiles'
import { loadOpenSeaBooks } from './open-sea-server'
import { withoutAnswers, type TodayBookPick } from '@/lib/play-content/book-reads'
import { openSeaPick, type OpenSeaShelfBook } from '@/lib/play-content/open-sea-shelf'

export async function loadOpenSeaShelf(childId: string): Promise<OpenSeaShelfBook[]> {
  if (!UUID.test(childId)) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  return (await loadOpenSeaBooks()).shelf
}

export async function openOpenSeaBook(childId: string, bookId: string): Promise<TodayBookPick | null> {
  if (!UUID.test(childId) || typeof bookId !== 'string' || bookId.length > 64) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const book = (await loadOpenSeaBooks()).byId.get(bookId)
  return book ? withoutAnswers(openSeaPick(book)) : null
}

export async function checkOpenSeaAnswer(childId: string, bookId: string, index: number, choice: string): Promise<{ correct: boolean; answer: string }> {
  if (!UUID.test(childId) || typeof bookId !== 'string' || !Number.isInteger(index) || index < 0 || index >= 10 || typeof choice !== 'string' || choice.length > 500) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const answer = (await loadOpenSeaBooks()).byId.get(bookId)?.questions[index]?.answer
  if (!answer) throw new Error('잘못된 요청이에요.')
  return { correct: answer === choice, answer }
}
