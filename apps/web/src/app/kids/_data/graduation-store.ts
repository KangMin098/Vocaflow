// apps/web/src/app/kids/_data/graduation-store.ts
/**
 * 졸업 평가 시도 저장소 — 포트(인터페이스) · DB 구현(public.play_graduation_attempts) · 테스트용 메모리 구현.
 * DB: 쓰기는 서버 service_role 클라이언트만(호출 쪽이 보호자 소유 확인을 마친 뒤), 읽기는 child_id + guardian_id 로 거른다.
 * 같은 아이·같은 서울 날짜 실제 시도는 부분 유니크(child_id, seoul_day) WHERE NOT preview — 23505 는 false(「오늘 이미 시도」).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import { MOTTO_SKILLS } from '@/lib/play-content/motto'
import type { GraduationAttempt, GraduationResponses, GraduationResults } from '@/lib/play-content/graduation'

export interface GraduationStore {
  list(guardianId: string, childId: string): Promise<GraduationAttempt[]>
  /** 같은 아이·같은 서울 날짜의 실제 시도가 이미 있으면 false(저장하지 않는다). */
  insert(guardianId: string, attempt: GraduationAttempt, responses?: GraduationResponses): Promise<boolean>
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

type AttemptRow = { id: unknown; child_id: unknown; guardian_id: unknown; set_id: unknown; seoul_day: unknown; results: unknown; preview: unknown; created_at: unknown }
const COLUMNS = 'id,child_id,guardian_id,set_id,seoul_day,results,preview,created_at'

function attemptFrom(row: AttemptRow, guardianId: string, childId: string): GraduationAttempt | null {
  if (row.guardian_id !== guardianId || row.child_id !== childId) return null
  if (typeof row.id !== 'string' || typeof row.set_id !== 'string' || typeof row.seoul_day !== 'string' || typeof row.preview !== 'boolean') return null
  const at = typeof row.created_at === 'string' ? new Date(row.created_at) : null
  if (!at || Number.isNaN(at.getTime())) return null
  const raw = row.results as Record<string, unknown> | null
  if (!raw || typeof raw !== 'object' || !MOTTO_SKILLS.every(skill => typeof raw[skill] === 'boolean')) return null
  const results = Object.fromEntries(MOTTO_SKILLS.map(skill => [skill, raw[skill] as boolean])) as GraduationResults
  return { id: row.id, childId, setId: row.set_id, day: row.seoul_day.slice(0, 10), at: at.toISOString(), results, preview: row.preview }
}

/**
 * DB 구현. readDb 는 보호자 세션(RLS SELECT) 또는 서버 클라이언트, writeDb 는 서버 전용 service_role 클라이언트.
 * 호출 쪽(graduation-actions)이 ownedChild 로 보호자 소유를 확인한 뒤에만 부른다.
 */
export function supabaseGraduationStore(readDb: SupabaseClient, writeDb: SupabaseClient): GraduationStore {
  return {
    async list(guardianId, childId) {
      const { data, error } = await readDb.from('play_graduation_attempts').select(COLUMNS).eq('child_id', childId).eq('guardian_id', guardianId).order('created_at', { ascending: true }).limit(200)
      if (error || !Array.isArray(data)) throw new Error('graduation attempts unreadable')
      return (data as AttemptRow[]).map(row => attemptFrom(row, guardianId, childId)).filter((row): row is GraduationAttempt => row !== null)
    },
    async insert(guardianId, attempt, responses) {
      const { error } = await writeDb.from('play_graduation_attempts').insert({
        id: attempt.id, child_id: attempt.childId, guardian_id: guardianId, set_id: attempt.setId, seoul_day: attempt.day,
        results: attempt.results, responses: responses ?? {}, preview: attempt.preview, created_at: attempt.at,
      })
      if (!error) return true
      if ((error as { code?: string }).code === '23505' && !attempt.preview) return false
      throw new Error('graduation attempt not saved')
    },
  }
}

/** 테스트 주입용(메모리 구현 등). 지정하지 않으면 액션이 DB 구현을 만든다. */
const globalStore = globalThis as unknown as { __playGraduationStore?: GraduationStore }
export function setGraduationStoreForTests(store: GraduationStore | undefined): void { globalStore.__playGraduationStore = store }
export function graduationStoreOverride(): GraduationStore | undefined { return globalStore.__playGraduationStore }
