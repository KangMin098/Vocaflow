// apps/web/src/app/kids/_data/open-sea-actions.ts
'use server'
// 56차 — 열린 바다 들머리 책장 서버 함수(개발에서만 책이 있다). 보호자 소유 확인 뒤 책장·책 한 권·답 확인만. 기록은 쓰지 않는다
// (읽은 양은 보상에 들어가지 않고, 열린 바다 읽기 기록 모양은 운영 쓰임 판정이 온 뒤 — PLAY_LATER).
// 57차 — 항구 차림(배 = 주제 × 칸 = 단계)과 책 한 권의 「읽은 뒤 한 가지」(채점·기록 없음)를 더한다. 차림표 전체는 보내지 않는다.
import { guardianClient, ownedChild, UUID } from './profiles'
import { loadOpenSeaBooks } from './open-sea-server'
import { withoutAnswers, type TodayBookPick } from '@/lib/play-content/book-reads'
import { openSeaPick, type OpenSeaShelfBook } from '@/lib/play-content/open-sea-shelf'
import type { OpenSeaAfterRead, OpenSeaHarborTheme } from '@/lib/play-content/open-sea-harbor'

const validBook = (bookId: unknown): bookId is string => typeof bookId === 'string' && bookId.length > 0 && bookId.length <= 64

async function owned(childId: string): Promise<void> {
  if (!UUID.test(childId)) throw new Error('잘못된 요청이에요.')
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
}

export async function loadOpenSeaShelf(childId: string): Promise<OpenSeaShelfBook[]> {
  await owned(childId)
  return (await loadOpenSeaBooks()).shelf
}

/** 항구 차림 — 배(주제)마다 칸(단계 1~4)의 표지·제목. 수·읽은 표시는 담지 않는다. */
export async function loadOpenSeaHarbor(childId: string): Promise<OpenSeaHarborTheme[]> {
  await owned(childId)
  return (await loadOpenSeaBooks()).harbor
}

export async function openOpenSeaBook(childId: string, bookId: string): Promise<TodayBookPick | null> {
  if (!UUID.test(childId) || !validBook(bookId)) throw new Error('잘못된 요청이에요.')
  await owned(childId)
  const book = (await loadOpenSeaBooks()).byId.get(bookId)
  return book ? withoutAnswers(openSeaPick(book)) : null
}

/** 책 한 권의 읽은 뒤 한 가지(그림 물음 하나 · 다시 말하기 틀). 없으면 null — 화면을 건너뛴다. */
export async function openOpenSeaAfterRead(childId: string, bookId: string): Promise<OpenSeaAfterRead | null> {
  if (!UUID.test(childId) || !validBook(bookId)) throw new Error('잘못된 요청이에요.')
  await owned(childId)
  return (await loadOpenSeaBooks()).after.get(bookId) ?? null
}

export async function checkOpenSeaAnswer(childId: string, bookId: string, index: number, choice: string): Promise<{ correct: boolean; answer: string }> {
  if (!UUID.test(childId) || !validBook(bookId) || !Number.isInteger(index) || index < 0 || index >= 10 || typeof choice !== 'string' || choice.length > 500) throw new Error('잘못된 요청이에요.')
  await owned(childId)
  const answer = (await loadOpenSeaBooks()).byId.get(bookId)?.questions[index]?.answer
  if (!answer) throw new Error('잘못된 요청이에요.')
  return { correct: answer === choice, answer }
}
