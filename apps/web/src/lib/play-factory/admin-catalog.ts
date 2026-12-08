// apps/web/src/lib/play-factory/admin-catalog.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { validatePlayBundle } from '@/app/kids/_data/bundles'
import type { FactoryManifest } from './model'
/** Guarded admin callers only. Learner rollout flags never choose a publication base. */
export async function loadFactoryBase(client = createAdminClient() as unknown as SupabaseClient): Promise<FactoryManifest | null> {
  const release = await client.from('play_bundle_releases').select('bundle_id,bundle_revision').eq('channel', 'default').maybeSingle()
  if (release.error) throw new Error('현재 발행 개정을 읽지 못했습니다. 기존 코스를 대신 발행하지 않습니다.')
  if (!release.data) return null
  const result = await client.from('play_content_bundles').select('id,revision,manifest').eq('id', release.data.bundle_id).eq('revision', release.data.bundle_revision).eq('status', 'published').single()
  if (result.error || !result.data) throw new Error('현재 발행 꾸러미가 없습니다. 발행을 중단합니다.')
  const manifest = validatePlayBundle(result.data.manifest)
  if (manifest.id !== result.data.id || manifest.revision !== result.data.revision) throw new Error('발행 꾸러미의 개정이 다릅니다.')
  return manifest
}
