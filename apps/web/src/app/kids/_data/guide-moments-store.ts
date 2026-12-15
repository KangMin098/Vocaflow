// apps/web/src/app/kids/_data/guide-moments-store.ts
// 순간 기록 저장소 선택 한 곳 — 승인 ① 전에는 서버 프로세스 메모리(개발 걷기용). 승인 뒤 Supabase 구현으로 바꾼다.
import 'server-only'
import { memoryGuideMoments, type GuideMomentsPort } from '@/lib/play-content/guide-moments'

const holder = globalThis as typeof globalThis & { __everyenGuideMoments?: GuideMomentsPort }

export function guideMomentsStore(): GuideMomentsPort {
  holder.__everyenGuideMoments ??= memoryGuideMoments()
  return holder.__everyenGuideMoments
}
