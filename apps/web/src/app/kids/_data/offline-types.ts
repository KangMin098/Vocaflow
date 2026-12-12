// apps/web/src/app/kids/_data/offline-types.ts
import type { KidsAttempt, KidsCourse } from '@/components/kids/contracts'

export interface PlayOfflinePreparation {
  version: 1
  guardianId: string
  childId: string
  preparedAt: string
  serverDate: string
  current: { course: KidsCourse; initialIndex: number } | null
  next: KidsCourse | null
  assets: { path: string; sha256: string; bytes: number }[]
}
export interface PlayOfflineSyncInput {
  guardianId: string
  childId: string
  courseId: string
  revision: string
  attempts: { index: number; attempt: KidsAttempt }[]
}
export interface PlayOfflineSyncResult { acknowledged: number[]; serverDate: string }
