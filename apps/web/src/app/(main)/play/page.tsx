// apps/web/src/app/(main)/play/page.tsx
//
// 소리 놀이 — 미취학(V0~V1) 과정 칸(segment-design 3막 H). 낱말은 `dictionary_kid_core` 0층 중
// 그리지 않아도 되는 색·모양·수만 서버에서 읽는다. 낱말이 모자라면 「준비 중」 안내로 돌아간다.

import type { Metadata } from 'next'

import { CourseComing } from '@/components/learner/CourseComing'
import { PlayKidBoard } from '@/components/play-kid/PlayKidBoard'
import { loadKidWords } from '@/lib/play-kid/words'

export const metadata: Metadata = { title: '소리 놀이' }
export const dynamic = 'force-dynamic'

export default async function Page() {
  const words = await loadKidWords()
  if (words.length < 4) return <CourseComing band="preschool" />
  return <PlayKidBoard words={words} />
}
