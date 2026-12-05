// apps/web/src/lib/admin/users-relations.ts
// 보호자 연결 · 동의 기록 · 학급 조회(서버 전용, 읽기 전용). admin 가드 뒤에서만 호출한다.
// 열람 기록(audit_logs)은 아직 적용 전이라 남기지 않는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { USERS_PAGE_SIZE } from './users-list-math'

export type Paged<T> = { status: 'ok'; rows: T[]; total: number } | { status: 'error' }

async function nameMap(admin: SupabaseClient, ids: string[]): Promise<Map<string, string | null>> {
  const m = new Map<string, string | null>()
  const uniq = [...new Set(ids)]
  if (!uniq.length) return m
  const { data } = await admin.from('user_profiles').select('user_id, display_name').in('user_id', uniq)
  for (const r of (data ?? []) as { user_id: string; display_name: string | null }[]) m.set(r.user_id, r.display_name)
  return m
}

/** 화면에는 계정 전체 ID 대신 앞 8자와 닉네임만 올린다 */
export function who(id: string, names: Map<string, string | null>): string {
  return `${names.get(id) ?? '닉네임 없음'} (${id.slice(0, 8)})`
}

export interface GuardianRow {
  id: string
  guardian: string
  child: string
  relation: string
  status: string
  confirmedAt: string | null
  createdAt: string
}

export async function fetchGuardianLinks(admin: SupabaseClient, page: number): Promise<Paged<GuardianRow>> {
  try {
    const from = (page - 1) * USERS_PAGE_SIZE
    const { data, count, error } = await admin
      .from('guardian_links')
      .select('id, guardian_user_id, child_user_id, relation, status, confirmed_at, created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + USERS_PAGE_SIZE - 1)
    if (error || !data) return { status: 'error' }
    const list = data as { id: string; guardian_user_id: string; child_user_id: string; relation: string; status: string; confirmed_at: string | null; created_at: string }[]
    const names = await nameMap(admin, list.flatMap((r) => [r.guardian_user_id, r.child_user_id]))
    return {
      status: 'ok',
      total: count ?? list.length,
      rows: list.map((r) => ({
        id: r.id,
        guardian: who(r.guardian_user_id, names),
        child: who(r.child_user_id, names),
        relation: r.relation,
        status: r.status,
        confirmedAt: r.confirmed_at,
        createdAt: r.created_at,
      })),
    }
  } catch {
    return { status: 'error' }
  }
}

export interface ConsentRow {
  id: string
  user: string
  grantedBy: string
  item: string
  version: string
  grantedAt: string
  revokedAt: string | null
}

export async function fetchConsents(admin: SupabaseClient, page: number): Promise<Paged<ConsentRow>> {
  try {
    const from = (page - 1) * USERS_PAGE_SIZE
    const { data, count, error } = await admin
      .from('user_consents')
      .select('id, user_id, granted_by, item, version, granted_at, revoked_at', { count: 'exact' })
      .order('granted_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + USERS_PAGE_SIZE - 1)
    if (error || !data) return { status: 'error' }
    const list = data as { id: string; user_id: string; granted_by: string; item: string; version: string; granted_at: string; revoked_at: string | null }[]
    const names = await nameMap(admin, list.flatMap((r) => [r.user_id, r.granted_by]))
    return {
      status: 'ok',
      total: count ?? list.length,
      rows: list.map((r) => ({
        id: r.id,
        user: who(r.user_id, names),
        grantedBy: who(r.granted_by, names),
        item: r.item,
        version: r.version,
        grantedAt: r.granted_at,
        revokedAt: r.revoked_at,
      })),
    }
  } catch {
    return { status: 'error' }
  }
}

export interface ClassRow {
  id: string
  name: string
  teacher: string
  members: number
  createdAt: string
}

/** 학급은 수가 적다(실측 1) — 한 쪽만 읽고 구성원 수는 해당 학급 것만 센다. 초대 코드는 올리지 않는다. */
export async function fetchClasses(admin: SupabaseClient, page: number): Promise<Paged<ClassRow>> {
  try {
    const from = (page - 1) * USERS_PAGE_SIZE
    const { data, count, error } = await admin
      .from('classes')
      .select('id, name, teacher_id, created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + USERS_PAGE_SIZE - 1)
    if (error || !data) return { status: 'error' }
    const list = data as { id: string; name: string; teacher_id: string; created_at: string }[]
    const names = await nameMap(admin, list.map((r) => r.teacher_id))
    const counts = new Map<string, number>()
    if (list.length) {
      const { data: mem, error: me } = await admin.from('class_members').select('class_id').in('class_id', list.map((r) => r.id)).limit(10000)
      if (me || !mem) return { status: 'error' }
      for (const m of mem as { class_id: string }[]) counts.set(m.class_id, (counts.get(m.class_id) ?? 0) + 1)
    }
    return {
      status: 'ok',
      total: count ?? list.length,
      rows: list.map((r) => ({ id: r.id, name: r.name, teacher: who(r.teacher_id, names), members: counts.get(r.id) ?? 0, createdAt: r.created_at })),
    }
  } catch {
    return { status: 'error' }
  }
}
