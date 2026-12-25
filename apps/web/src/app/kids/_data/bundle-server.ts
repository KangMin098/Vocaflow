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

/**
 * 함수·표가 아직 없는 DB(개발 채널 SQL 미적용) — 이때는 쓰기 함수들도 default 를 쓰므로 화면도 default 로 둔다.
 * PGRST205 = PostgREST 가 표를 스키마 캐시에서 못 찾음(출시 이력 표 release-history.sql 적용 전).
 */
function missingDevChannelObjects(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return error.code === 'PGRST202' || error.code === 'PGRST205' || error.code === '42883' || error.code === '42P01'
}

const CATALOG_ERROR = '발행한 코스를 확인하지 못했어요.'

type ReleaseRow = { channel: string; bundle_id: string; bundle_revision: string }
type BundleRow = { id: string; revision: string; manifest: unknown; created_by?: string | null }
type BundleKey = { id: string; revision: string }
const same = (a: BundleKey, b: BundleKey) => a.id === b.id && a.revision === b.revision

/**
 * 출시 이력 표가 없을 때의 옛 규칙 — 개발 출시 행이 가리키지만 default 였다는 증거가 없는 꾸러미를 뺀다.
 * play_bundle_releases 는 채널당 지금 한 행뿐(channel PK · upsert)이라 증거 둘로만 남긴다(둘 다 아니면 dev 전용으로 본다):
 *  1) 지금 default 출시가 가리키는 꾸러미
 *  2) created_by 가 있는 꾸러미 — play_factory_publish 만 created_by 를 채우고, 그 함수는 같은 트랜잭션에서
 *     default 출시를 그 꾸러미로 옮긴다(= 한때 default). 개발 발행 SQL(release.sql)과 시드 마이그레이션은 비워 둔다.
 * 구멍: dev 행을 지우면(rollback.sql) 증거도 사라져 그 꾸러미가 다시 보인다 — 그래서 이력 표가 있으면 그것을 쓴다.
 */
function devOnlyBundlesWithoutLog(releases: ReleaseRow[], rows: BundleRow[]): BundleKey[] {
  const current = releases.find(row => row.channel === 'default')
  return releases
    .filter(row => row.channel !== 'default')
    .map(row => ({ id: row.bundle_id, revision: row.bundle_revision }))
    .filter(key => !(current && same(key, { id: current.bundle_id, revision: current.bundle_revision })))
    .filter(key => !rows.some(row => same(row, key) && row.created_by))
}

/**
 * default 채널 history 에서 뺄 꾸러미(dev 전용).
 * 출시 이력 표(play_bundle_release_log · 덧붙이기 전용 · play_bundle_releases INSERT/UPDATE 트리거 + 적용 때 백필)가 있으면:
 *   dev 로 나간 적이 있고(이력 또는 지금 출시 행) · default 로 나간 적이 없고 · 지금 default 가 아니고 · created_by 도 없는 꾸러미.
 *   dev 행을 지워도 이력의 dev 행은 남으므로 계속 빠진다.
 * 없으면(null) 옛 규칙(devOnlyBundlesWithoutLog).
 * dev 로 나간 적이 없는 꾸러미(예전 default 들 · 백필의 legacy)는 늘 남는다 — default 아이가 시작해 묶인 개정을 숨기지 않는다.
 * 빠진 꾸러미 안의 코스·퀴즈도 같은 id·개정이 다른 꾸러미에 있으면(섬 1 처럼 바이트가 같으면) 그 꾸러미로 계속 찾힌다.
 */
function devOnlyBundles(releases: ReleaseRow[], rows: BundleRow[], log: ReleaseRow[] | null): BundleKey[] {
  if (!log) return devOnlyBundlesWithoutLog(releases, rows)
  const current = releases.find(row => row.channel === 'default')
  const keyOf = (row: ReleaseRow): BundleKey => ({ id: row.bundle_id, revision: row.bundle_revision })
  const everDefault = log.filter(row => row.channel === 'default').map(keyOf)
  if (current) everDefault.push(keyOf(current))
  const everDev = [...log, ...releases].filter(row => row.channel !== 'default').map(keyOf)
  return everDev
    .filter((key, index) => everDev.findIndex(other => same(other, key)) === index)
    .filter(key => !everDefault.some(other => same(other, key)))
    .filter(key => !rows.some(row => same(row, key) && row.created_by))
}

/** 출시 이력. 표가 아직 없으면(release-history.sql 적용 전) null = 옛 규칙. 그 밖의 오류·잘린 결과는 막는다. */
async function releaseLog(db: SupabaseClient): Promise<ReleaseRow[] | null> {
  const result = await db.from('play_bundle_release_log').select('channel,bundle_id,bundle_revision', { count: 'exact' })
  if (missingDevChannelObjects(result.error)) {
    console.warn(`[play-bundle] play_bundle_release_log 가 아직 없습니다(${result.error?.code}) — 지금 출시 행 · created_by 로 dev 전용 꾸러미를 가립니다.`)
    return null
  }
  if (result.error || !Array.isArray(result.data) || result.count !== result.data.length) throw new Error(CATALOG_ERROR)
  return result.data as ReleaseRow[]
}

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
 * history: dev 채널은 발행 꾸러미 전부. default 채널은 dev 전용 꾸러미(devOnlyBundles · 출시 이력 표 우선)를 뺀다 — id·개정으로 섬 2 를 열지 못하게.
 */
export async function loadPlayCatalog(childId?: string): Promise<ResolvedPlayCatalog> {
  if (!playBundlesEnabled()) return { units: KIDS_UNITS, courses: KIDS_COURSES, quizzes: KIDS_UNIT_QUIZZES, islands: [], channel: 'default' }
  const { db: guardianDb, guardianId } = await guardianClient()
  const askDev = devBundleChannelOpen(childId)
  // 개발 꾸러미는 자기 아이에게만 — 남의 아이 id 로 개발 꾸러미를 엿보지 못하게.
  if (askDev) await ownedChild(guardianDb, guardianId, childId!)
  // Authenticated clients must never read authored answer keys directly through PostgREST.
  const db = createAdminClient() as unknown as SupabaseClient
  const [releases, dev] = await Promise.all([
    db.from('play_bundle_releases').select('channel,bundle_id,bundle_revision'),
    askDev ? devActiveBundle(db, childId!) : Promise.resolve(null),
  ])
  if (releases.error || !Array.isArray(releases.data)) throw new Error(CATALOG_ERROR)
  const releaseRows = releases.data as ReleaseRow[]
  const release = releaseRows.find(row => row.channel === 'default')
  if (!release) throw new Error(CATALOG_ERROR)
  const result = await db.from('play_content_bundles').select('id,revision,manifest,created_by', { count: 'exact' }).eq('status', 'published')
  if (result.error || !Array.isArray(result.data) || result.count !== result.data.length) throw new Error(CATALOG_ERROR)
  const rows = result.data as BundleRow[]
  const published: PlayBundle[] = rows.map(row => {
    const bundle = validatePlayBundle(row.manifest)
    if (bundle.id !== row.id || bundle.revision !== row.revision) throw new Error('꾸러미 개정이 다릅니다.')
    return bundle
  })
  const target = dev ?? { id: release.bundle_id, revision: release.bundle_revision }
  const active = published.find(bundle => same(bundle, target))
  if (!active) throw new Error(CATALOG_ERROR)
  const channel: PlayBundleChannel = same(active, { id: release.bundle_id, revision: release.bundle_revision }) ? 'default' : 'dev'
  const hidden = channel === 'dev' ? [] : devOnlyBundles(releaseRows, rows, await releaseLog(db))
  const history = hidden.length ? published.filter(bundle => !hidden.some(key => same(bundle, key))) : published
  return { ...active, bundle: { id: active.id, revision: active.revision }, history, channel }
}
