// apps/web/src/app/kids/_data/profiles.ts
import 'server-only'
import { cookies } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import type { KidsProfile } from '@/components/kids/contracts'
import { PLAY_PROFILE_COOKIE } from '@/lib/brand'
import { playRequest } from '@/lib/play-api/context'

export const KIDS_PROFILE_COOKIE = PLAY_PROFILE_COOKIE
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export interface KidsAccount { signedIn: boolean; profiles: KidsProfile[]; selectedId: string | null; available: boolean }

export async function guardianClient() {
  const db: SupabaseClient = await createClient()
  const { data, error } = await db.auth.getUser()
  if (error || !data.user) throw new Error('보호자 로그인이 필요합니다.')
  return { db, guardianId: data.user.id }
}

export async function ownedChild(db: SupabaseClient, guardianId: string, childId: string) {
  if (!UUID.test(childId)) throw new Error('아이 프로필을 다시 선택해 주세요.')
  const { data, error } = await db.from('kids_child_profiles').select('id').eq('id', childId).eq('guardian_id', guardianId).maybeSingle()
  if (error || !data) throw new Error('아이 프로필을 확인하지 못했습니다.')
}

export async function loadKidsAccount(): Promise<KidsAccount> {
  const db: SupabaseClient = await createClient()
  const { data: auth, error: authError } = await db.auth.getUser()
  if (authError || !auth.user) return { signedIn: false, profiles: [], selectedId: null, available: true }
  const { data, error } = await db.from('kids_child_profiles').select('id, display_name, avatar').eq('guardian_id', auth.user.id).order('created_at')
  if (error) return { signedIn: true, profiles: [], selectedId: null, available: false }
  const profiles: KidsProfile[] = (data ?? []).map(row => ({ id: row.id, name: row.display_name, avatar: row.avatar }))
  // 패드 앱은 고른 아이를 요청 머리글로 보낸다(쿠키 없음). 어느 쪽이든 이 보호자의 프로필일 때만 고른다.
  const play = playRequest()
  const selected = play ? play.childId : (await cookies()).get(KIDS_PROFILE_COOKIE)?.value
  return { signedIn: true, profiles, selectedId: profiles.some(profile => profile.id === selected) ? selected! : null, available: true }
}
