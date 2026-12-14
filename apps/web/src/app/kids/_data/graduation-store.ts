// apps/web/src/app/kids/_data/graduation-store.ts
/**
 * 졸업 평가 시도 저장소 — 포트(인터페이스)와 지금 쓰는 메모리 구현.
 * 정직하게: 졸업 시도를 담을 DB 표는 아직 없다. 표 초안은 supabase/migrations/…_play_graduation_attempts.sql
 * (적용 안 함 · 승인 대기)이고, 그 전까지는 서버 프로세스 메모리에만 둔다 — 서버를 다시 켜면 사라지고,
 * 여러 서버 인스턴스끼리 나누지 않는다. 실제 졸업 평가는 검수된 재료가 생길 때까지 열리지 않으므로
 * 지금 이 메모리에 쌓이는 것은 어드민 미리보기 시도뿐이다.
 */
import type { GraduationAttempt } from '@/lib/play-content/graduation'

export interface GraduationStore {
  list(guardianId: string, childId: string): Promise<GraduationAttempt[]>
  /** 같은 아이·같은 서울 날짜의 실제 시도가 이미 있으면 false(저장하지 않는다). */
  insert(guardianId: string, attempt: GraduationAttempt): Promise<boolean>
}

export function memoryGraduationStore(): GraduationStore {
  const rows = new Map<string, GraduationAttempt[]>()
  const key = (guardianId: string, childId: string) => `${guardianId}:${childId}`
  return {
    async list(guardianId, childId) { return [...(rows.get(key(guardianId, childId)) ?? [])] },
    async insert(guardianId, attempt) {
      const list = rows.get(key(guardianId, attempt.childId)) ?? []
      if (!attempt.preview && list.some(row => !row.preview && row.day === attempt.day)) return false
      rows.set(key(guardianId, attempt.childId), [...list, attempt])
      return true
    },
  }
}

const globalStore = globalThis as unknown as { __playGraduationStore?: GraduationStore }
/** 지금 쓰는 저장소. DB 표가 승인·적용되면 여기만 DB 구현으로 바꾼다. */
export function graduationStore(): GraduationStore {
  return (globalStore.__playGraduationStore ??= memoryGraduationStore())
}
