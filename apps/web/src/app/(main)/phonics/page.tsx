// apps/web/src/app/(main)/phonics/page.tsx
//
// 파닉스 — 구간별 과정 칸(segment-design ⑤-2). 과정 본체가 생기기 전까지 「준비 중」 안내를 보인다.

import type { Metadata } from 'next'

import { CourseComing } from '@/components/learner/CourseComing'

export const metadata: Metadata = { title: '파닉스 · 준비 중' }

export default function Page() {
  return <CourseComing band="elementary" />
}
