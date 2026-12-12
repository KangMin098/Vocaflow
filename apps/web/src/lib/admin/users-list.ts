// apps/web/src/lib/admin/users-list.ts
// /admin/users 계정 목록 조회(서버 전용). admin 가드 뒤에서만 호출한다.
// 내부·합성 판정은 account-classification.ts 를 그대로 쓴다(지표마다 다른 판정 금지).
// 열람 기록(audit_logs)은 아직 없다 — 읽기만 한다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { classifyAccount, INTERNAL_ROLES, parseAccountRegistry, type AccountClass, type AccountRegistry } from './account-classification'
import { EXTERNAL_IDS_ENV, INTERNAL_IDS_ENV } from './account-cohort'
import { isDiagnosed, USERS_PAGE_SIZE } from './users-list-math'
import type { AudienceBand } from '@/lib/learner/audience'

const AUTH_PAGE = 1000
const AUTH_MAX_PAGES = 100

export interface UserRow {
  id: string
  email: string | null
  nickname: string | null
  band: string | null
  grade: string | null
  vLevel: number | null
  purposes: string[]
  diagnosed: boolean
  role: string
  createdAt: string | null
  cls: AccountClass
  /** 미분류인데 예약·자사 도메인 */
  syntheticHint: boolean
}

export type UsersResult =
  | { status: 'ok'; rows: UserRow[]; total: number; registryInvalid: boolean }
  | { status: 'error' }

async function readAuthUsers(admin: SupabaseClient): Promise<Map<string, string | null> | null> {
  const map = new Map<string, string | null>()
  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: AUTH_PAGE })
    if (error || !data) return null
    for (const u of data.users as { id: string; email?: string | null }[]) map.set(u.id, u.email ?? null)
    if (data.users.length < AUTH_PAGE) break
    if (page >= AUTH_MAX_PAGES) return null
  }
  return map
}

type ProfileRow = {
  user_id: string
  display_name: string | null
  audience_band: string | null
  school_grade: string | null
  current_v_level: number | null
  purposes: string[] | null
  v_level_diagnosed_at: string | null
  role: string
  created_at: string | null
}

export async function fetchUsersPage(
  admin: SupabaseClient,
  opts: { band: AudienceBand | null; q: string | null; page: number },
  env: Record<string, string | undefined> = process.env,
): Promise<UsersResult> {
  try {
    const parsed = parseAccountRegistry(env[INTERNAL_IDS_ENV], env[EXTERNAL_IDS_ENV])
    const registryInvalid = parsed.status === 'invalid'
    const registry: AccountRegistry = parsed.status === 'invalid' ? { internal: new Set(), externalVerified: new Set() } : parsed.registry

    const emails = await readAuthUsers(admin)
    if (!emails) return { status: 'error' }

    let query = admin
      .from('user_profiles')
      .select('user_id, display_name, audience_band, school_grade, current_v_level, purposes, v_level_diagnosed_at, role, created_at', { count: 'exact' })
    if (opts.band) query = query.eq('audience_band', opts.band)
    if (opts.q) {
      const needle = opts.q.toLowerCase()
      const ids = [...emails].filter(([, e]) => e?.toLowerCase().includes(needle)).map(([id]) => id).slice(0, 200)
      query = query.or([`display_name.ilike.%${opts.q}%`, ...(ids.length ? [`user_id.in.(${ids.join(',')})`] : [])].join(','))
    }
    const from = (opts.page - 1) * USERS_PAGE_SIZE
    const { data, count, error } = await query
      .order('created_at', { ascending: false, nullsFirst: false })
      .order('user_id', { ascending: true })
      .range(from, from + USERS_PAGE_SIZE - 1)
    if (error || !data) return { status: 'error' }

    const rows = (data as ProfileRow[]).map((p): UserRow => {
      const email = emails.get(p.user_id) ?? null
      const c = classifyAccount({ id: p.user_id, role: INTERNAL_ROLES.includes(p.role) ? p.role : null, email }, registry)
      return {
        id: p.user_id,
        email,
        nickname: p.display_name,
        band: p.audience_band,
        grade: p.school_grade,
        vLevel: p.current_v_level,
        purposes: p.purposes ?? [],
        diagnosed: isDiagnosed(p),
        role: p.role,
        createdAt: p.created_at,
        cls: c.cls,
        syntheticHint: c.internalHint,
      }
    })
    return { status: 'ok', rows, total: count ?? rows.length, registryInvalid }
  } catch {
    return { status: 'error' }
  }
}
