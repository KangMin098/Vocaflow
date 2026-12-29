// apps/web/src/app/kids/_data/edition-server.ts
// 개발 채널의 섬 판(edition) 읽기 — 개발 출시 행(play_bundle_releases channel 'dev')이 가리키는 꾸러미의 manifest->edition 만 읽는다.
// 운영 빌드 · 운영 배포 · 개발 꾸러미 가지가 닫힌 환경에서는 늘 null(옛 판 그대로). 꾸러미 행은 바뀌지 않으므로(play_publication_immutable) (id · revision)으로 담아 둔다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { readPlayEdition, type PlayEdition } from '@/lib/play-content/play-edition'

const cache = new Map<string, PlayEdition | null>()

/** 시험 전용. */
export function clearPlayEditionCache(): void { cache.clear() }

/** 개발 판을 물어봐도 되는가 — bundle-server devBundleChannelOpen 과 같은 운영 판정(아이 명단은 쓰지 않는 책장 공용 판정). */
export function devEditionOpen(env: Record<string, string | undefined> = process.env): boolean {
  if (env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production' || env.NEXT_PUBLIC_VERCEL_ENV === 'production') return false
  return env.PLAY_DEV_BUNDLE_CHANNEL === 'dev'
}

/** 지금 개발 출시의 판. 없거나 읽지 못하면 null — 책장은 옛 판 그대로 보인다(판 때문에 책장이 비지 않게). */
export async function loadDevPlayEdition(db: SupabaseClient, env: Record<string, string | undefined> = process.env): Promise<PlayEdition | null> {
  if (!devEditionOpen(env)) return null
  try {
    const release = await db.from('play_bundle_releases').select('bundle_id,bundle_revision').eq('channel', 'dev').maybeSingle()
    const row = release.data as { bundle_id?: string; bundle_revision?: string } | null
    if (release.error || !row?.bundle_id || !row.bundle_revision) return null
    const key = `${row.bundle_id} ${row.bundle_revision}`
    if (cache.has(key)) return cache.get(key) ?? null
    const body = await db.from('play_content_bundles').select('edition:manifest->edition').eq('id', row.bundle_id).eq('revision', row.bundle_revision).maybeSingle()
    if (body.error) return null
    const edition = readPlayEdition({ edition: (body.data as { edition?: unknown } | null)?.edition })
    cache.set(key, edition)
    return edition
  } catch {
    return null
  }
}
