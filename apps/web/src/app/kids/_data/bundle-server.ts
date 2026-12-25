// apps/web/src/app/kids/_data/bundle-server.ts
import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { guardianClient, ownedChild } from './profiles'
import type { SupabaseClient } from '@supabase/supabase-js'
import { KIDS_COURSES, KIDS_UNITS } from './catalog'
import { KIDS_UNIT_QUIZZES } from './quiz-catalog'
import { validatePlayBundle, type PlayBundle, type PlayCatalog } from './bundles'

export function playBundlesEnabled(): boolean { return process.env.PLAY_BUNDLES_ENABLED === '1' }

export type PlayBundleChannel = 'default' | 'dev'
export type ResolvedPlayCatalog = PlayCatalog & { channel: PlayBundleChannel }

/**
 * 개발 채널을 물어봐도 되는가 — 운영 빌드·운영 배포에서는 늘 거짓(guide-server devGuideBranchOpen 과 같은 운영 판정).
 * 어느 아이가 개발 아이인지는 여기서 정하지 않는다: 명단 정본은 DB 표 play_dev_channel_children 이고,
 * 고르기는 쓰기 함수들과 같은 DB 함수 play_active_manifest(p_child) 가 한다 — 화면과 쓰기가 다른 꾸러미를 볼 수 없게.
 */
export function devBundleChannelOpen(childId: string | undefined, env: Record<string, string | undefined> = process.env): boolean {
  if (!childId) return false
  if (env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production' || env.NEXT_PUBLIC_VERCEL_ENV === 'production') return false
  return env.PLAY_DEV_BUNDLE_CHANNEL === 'dev'
}

/** 함수·표가 아직 없는 DB(개발 채널 SQL 미적용) — 이때는 쓰기 함수들도 default 를 쓰므로 화면도 default 로 둔다. */
function missingDevChannelObjects(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return error.code === 'PGRST202' || error.code === '42883' || error.code === '42P01'
}

const CATALOG_ERROR = '발행한 코스를 확인하지 못했어요.'

/** 이 아이가 받을 꾸러미의 id·개정. 개발 가지가 닫혔거나 DB 함수가 없으면 null(= default). */
async function devActiveBundle(db: SupabaseClient, childId: string): Promise<{ id: string; revision: string } | null> {
  const result = await db.rpc('play_active_manifest', { p_child: childId })
  if (missingDevChannelObjects(result.error)) {
    console.warn(`[play-bundle] play_active_manifest 가 아직 없습니다(${result.error?.code}) — 개발 채널 SQL 적용 전이라 default 꾸러미를 씁니다.`)
    return null
  }
  if (result.error || result.data === null || result.data === undefined) throw new Error(CATALOG_ERROR)
  const manifest = validatePlayBundle(result.data)
  return { id: manifest.id, revision: manifest.revision }
}

/**
 * Explicit legacy rollout only. Once enabled, DB errors never substitute a local catalog.
 * childId 가 없거나(관리·공용 호출) 개발 가지가 닫혀 있으면 늘 default 채널.
 * 개발 가지가 열린 아이는 DB 의 play_active_manifest 가 고른 꾸러미(명단에 있고 dev 발행 행이 있으면 dev, 아니면 default).
 */
export async function loadPlayCatalog(childId?: string): Promise<ResolvedPlayCatalog> {
  if (!playBundlesEnabled()) return { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES, islands: [], channel: 'default' }
  const { db: guardianDb, guardianId } = await guardianClient()
  const askDev = devBundleChannelOpen(childId)
  // 개발 꾸러미는 자기 아이에게만 — 남의 아이 id 로 개발 꾸러미를 엿보지 못하게.
  if (askDev) await ownedChild(guardianDb, guardianId, childId!)
  // Authenticated clients must never read authored answer keys directly through PostgREST.
  const db = createAdminClient() as unknown as SupabaseClient
  const [release, dev] = await Promise.all([
    db.from('play_bundle_releases').select('bundle_id,bundle_revision').eq('channel', 'default').single(),
    askDev ? devActiveBundle(db, childId!) : Promise.resolve(null),
  ])
  if (release.error || !release.data) throw new Error(CATALOG_ERROR)
  const result = await db.from('play_content_bundles').select('id,revision,manifest', { count: 'exact' }).eq('status', 'published')
  if (result.error || !Array.isArray(result.data) || result.count !== result.data.length) throw new Error(CATALOG_ERROR)
  const history: PlayBundle[] = result.data.map(row => {
    const bundle = validatePlayBundle(row.manifest)
    if (bundle.id !== row.id || bundle.revision !== row.revision) throw new Error('꾸러미 개정이 다릅니다.')
    return bundle
  })
  const target = dev ?? { id: release.data.bundle_id, revision: release.data.bundle_revision }
  const active = history.find(bundle => bundle.id === target.id && bundle.revision === target.revision)
  if (!active) throw new Error(CATALOG_ERROR)
  const channel: PlayBundleChannel = active.id === release.data.bundle_id && active.revision === release.data.bundle_revision ? 'default' : 'dev'
  return { ...active, bundle: { id: active.id, revision: active.revision }, history, channel }
}
