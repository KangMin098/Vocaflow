// apps/web/src/app/kids/_data/bundle-server.ts
import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { guardianClient } from './profiles'
import type { SupabaseClient } from '@supabase/supabase-js'
import { KIDS_COURSES, KIDS_UNITS } from './catalog'
import { KIDS_UNIT_QUIZZES } from './quiz-catalog'
import { validatePlayBundle, type PlayCatalog } from './bundles'

export function playBundlesEnabled(): boolean { return process.env.PLAY_BUNDLES_ENABLED === '1' }

/** Explicit legacy rollout only. Once enabled, DB errors never substitute a local catalog. */
export async function loadPlayCatalog(): Promise<PlayCatalog> {
  if (!playBundlesEnabled()) return { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES, islands: [] }
  await guardianClient()
  // Authenticated clients must never read authored answer keys directly through PostgREST.
  const db = createAdminClient() as unknown as SupabaseClient
  const release = await db.from('play_bundle_releases').select('bundle_id,bundle_revision').eq('channel', 'default').single()
  if (release.error || !release.data) throw new Error('발행한 코스를 확인하지 못했어요.')
  const result = await db.from('play_content_bundles').select('id,revision,manifest', { count: 'exact' }).eq('status', 'published')
  if (result.error || !Array.isArray(result.data) || result.count !== result.data.length) throw new Error('발행한 코스를 확인하지 못했어요.')
  const history = result.data.map(row => {
    const bundle = validatePlayBundle(row.manifest)
    if (bundle.id !== row.id || bundle.revision !== row.revision) throw new Error('꾸러미 개정이 다릅니다.')
    return bundle
  })
  const active = history.find(bundle => bundle.id === release.data.bundle_id && bundle.revision === release.data.bundle_revision)
  if (!active) throw new Error('발행한 코스를 확인하지 못했어요.')
  return { ...active, bundle: { id: active.id, revision: active.revision }, history }
}
