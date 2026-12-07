// apps/web/src/app/kids/actions.ts
'use server'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import type { KidsProfile } from '@/components/kids/contracts'
import { guardianClient, KIDS_PROFILE_COOKIE, ownedChild } from './_data/profiles'
import { loadKidsCourse } from './_data/load-course'

export async function createKidsProfile(input: Omit<KidsProfile, 'id'> & { guardianConsent: boolean }): Promise<void> {
  const { db } = await guardianClient()
  if (input.guardianConsent !== true) throw new Error('보호자 동의가 필요합니다.')
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  if (!name || name.length > 20 || !['seed', 'shell', 'leaf'].includes(input.avatar)) throw new Error('이름과 얼굴을 확인해 주세요.')
  const { data, error } = await db.rpc('create_kids_child_profile', { p_display_name: name, p_avatar: input.avatar, p_guardian_consent: true })
  if (error || !data) throw new Error('프로필을 저장하지 못했습니다.')
  ;(await cookies()).set(KIDS_PROFILE_COOKIE, data, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/kids', maxAge: 60 * 60 * 24 * 365 })
  revalidatePath('/kids', 'layout')
}

export async function selectKidsProfile(profile: KidsProfile): Promise<void> {
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, profile.id)
  ;(await cookies()).set(KIDS_PROFILE_COOKIE, profile.id, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/kids', maxAge: 60 * 60 * 24 * 365 })
  revalidatePath('/kids', 'layout')
}

export async function loadKidsProgress(childId: string, courseId: string, revision: string): Promise<number> {
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const { data, error } = await db.from('kids_course_progress').select('activity_index').eq('child_id', childId).eq('guardian_id', guardianId).eq('course_id', courseId).eq('revision', revision).maybeSingle()
  if (error) throw new Error('이어할 위치를 읽지 못했습니다.')
  return data?.activity_index ?? 0
}

export async function saveKidsProgress(childId: string, courseId: string, revision: string, activityIndex: number): Promise<void> {
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const { course } = await loadKidsCourse()
  if (!course || course.id !== courseId || course.revision !== revision || !Number.isInteger(activityIndex) || activityIndex < 0 || activityIndex > course.activities.length) throw new Error('코스와 진행 위치를 확인하지 못했습니다.')
  const { error } = await db.from('kids_course_progress').upsert({ child_id: childId, guardian_id: guardianId, course_id: courseId, revision, activity_index: activityIndex }, { onConflict: 'child_id,course_id,revision' })
  if (error) throw new Error('이어할 위치를 저장하지 못했습니다.')
}
