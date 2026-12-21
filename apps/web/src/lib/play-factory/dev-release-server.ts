// apps/web/src/lib/play-factory/dev-release-server.ts
// 개발 발행 관리(PLAY_ADMIN_MASTER_DESIGN §4) — 관문 입력을 DB 에서 모아 devReleaseGate 를 부르고,
// elements.release 를 이전 해시 조건으로 갱신한다(elements_sha256 재계산 · status·revision 그대로 · 운영 발행 무변경).
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import voiceIndex from '@/lib/play-content/voice-g1.json'
import { createAdminClient } from '@/lib/supabase/admin'
import { bundleSha256 } from './book-bundle-hash'
import type { PlayBookBundleElements } from './book-bundle'
import { checkBundleAgainstBook, loadStoryWords, type BundleRow } from './book-shelf-server'
import { devReleaseGate } from './dev-release'
import { confirmRecords, devBoardRow, devReleaseClips, planDevRelease, type ConfirmRecord, type DevBoardRow, type DevReleaseAction } from './dev-release-action'
import type { GateResult } from './guide-pack'
import { guideContentRevision, inCSample } from './guide-review'
import { playLicenseOk } from './play-license'
import { narrationStateOf } from './band-stock'
import { readPlayUsage, usageHasDevUse } from '@/lib/play-content/storyweaver-usage'

const VOICE_GUIDE: Readonly<Record<string, string>> = (voiceIndex as { guide?: Record<string, string> }).guide ?? {}

const altTexts = (ills: unknown): string[] => (Array.isArray(ills) ? (ills as { alt?: unknown }[]).map((i) => (typeof i?.alt === 'string' ? i.alt : '')).filter(Boolean) : [])

/** 개발 발행 관문 — 운영 관문(guideGateFor)과 같은 입력(권리·쓰임·낱말·이야기 낱말 storyWords) + 영어 소리 클립. */
export async function devGateFor(row: Pick<BundleRow, 'book_id' | 'revision' | 'elements'>, client: SupabaseClient): Promise<GateResult> {
  const g = row.elements.guide
  if (!g) return { ok: false, reasons: ['guide'] }
  const { data: book, error } = await client.from('library_books').select('license,age_band,illustrations').eq('id', row.book_id).single()
  if (error || !book) throw new Error('책을 찾지 못했다')
  const kids = book.age_band === 'kids'
  const words = altTexts(book.illustrations)
  const clips = devReleaseClips(g, VOICE_GUIDE)
  return devReleaseGate({
    guide: g,
    revision: guideContentRevision(g, row.revision),
    pageCount: Array.isArray(book.illustrations) ? book.illustrations.length : undefined,
    rightsOk: kids && playLicenseOk(book.license as string | null),
    usageOk: kids && Number.isInteger(g.island) && g.island >= 1 && g.island <= 6,
    wordsOk: (await checkBundleAgainstBook(row.book_id, row.elements, client)).passed,
    inCSample: inCSample(row.book_id),
    bookWords: words,
    storyWords: await loadStoryWords(words, client),
    requiredClipIds: clips.required,
    availableClipIds: clips.available,
    narration: narrationStateOf(row.elements),
    usageDevOk: usageHasDevUse(readPlayUsage(await catalogMeta(row.book_id, client))),
  })
}

/** 카탈로그 curation_meta(쓰임 판정 자리) — 없으면 null. */
async function catalogMeta(bookId: string, client: SupabaseClient): Promise<unknown> {
  const { data, error } = await client.from('library_seed_catalog').select('curation_meta').eq('imported_book_id', bookId).limit(1)
  if (error) throw new Error('카탈로그를 읽지 못했다')
  return data?.[0]?.curation_meta ?? null
}

async function rowById(id: string, client: SupabaseClient): Promise<BundleRow> {
  const { data, error } = await client.from('play_book_bundles').select('*').eq('id', id).single()
  if (error || !data) throw new Error('꾸러미를 찾지 못했다')
  return data as BundleRow
}

export interface DevReleaseStatus { id: string; revision: number; status: string; release: 'dev' | 'prod'; sha: string; gate: GateResult; records: ConfirmRecord[] }

/** 화면용 — 개발 발행 관문·현재 표시·확인 기록. 읽기만. */
export async function devReleaseStatus(id: string, client = createAdminClient() as unknown as SupabaseClient): Promise<DevReleaseStatus> {
  const row = await rowById(id, client)
  const el = row.elements as unknown as Record<string, unknown>
  return { id: row.id, revision: row.revision, status: row.status, release: el.release === 'dev' ? 'dev' : 'prod', sha: row.elements_sha256, gate: await devGateFor(row, client), records: confirmRecords(row.elements.guide, el) }
}

/**
 * 개발 발행·해제. expectedSha = 화면이 본 elements_sha256 — 저장 해시가 다르면 거부, 갱신도 같은 해시 조건(경합 시 0행 → 거부).
 * status·revision 은 바꾸지 않는다. 발행은 서버가 관문을 다시 판정한 뒤에만.
 */
export async function setDevRelease(id: string, expectedSha: string, action: DevReleaseAction, client = createAdminClient() as unknown as SupabaseClient): Promise<{ id: string; release: 'dev' | 'prod'; sha: string }> {
  const row = await rowById(id, client)
  const gate = action === 'release' ? await devGateFor(row, client) : null
  const plan = planDevRelease({ status: row.status, edition_id: row.edition_id, elements: row.elements as unknown as Record<string, unknown>, elements_sha256: row.elements_sha256 }, expectedSha, action, gate)
  if (!plan.ok) throw new DevReleaseError(plan.error, plan.code === 'conflict' ? 409 : 422)
  const elements = plan.elements as unknown as PlayBookBundleElements
  const sha = bundleSha256(elements)
  const { data, error } = await client.from('play_book_bundles').update({ elements, elements_sha256: sha }).eq('id', id).eq('elements_sha256', expectedSha).select('id')
  if (error) throw new Error(`개발 발행을 저장하지 못했다: ${error.message}`)
  if (!data?.length) throw new DevReleaseError('꾸러미가 그 사이 바뀌었습니다 — 다시 불러오세요', 409)
  return { id, release: plan.release, sha }
}

export class DevReleaseError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

/** 현황판 — 이끎 꾸러미(판 없는 책 꾸러미, 책마다 최신 개정)의 개발 발행 상태. 읽기만. */
export async function loadDevReleaseBoard(client = createAdminClient() as unknown as SupabaseClient): Promise<DevBoardRow[]> {
  const { data, error } = await client.from('play_book_bundles').select('*, book:library_books(title)').is('edition_id', null).order('revision', { ascending: false }).limit(500)
  if (error) throw new Error(`꾸러미 목록을 읽지 못했다: ${error.message}`)
  const latest = new Map<string, BundleRow & { book?: { title?: string } }>()
  for (const r of (data ?? []) as (BundleRow & { book?: { title?: string } })[]) if (r.elements?.guide && !latest.has(r.book_id)) latest.set(r.book_id, r)
  const rows: DevBoardRow[] = []
  for (const r of latest.values()) {
    let gate: GateResult
    try { gate = await devGateFor(r, client) } catch (e) { gate = { ok: false, reasons: [`read_error:${e instanceof Error ? e.message : 'unknown'}`] } }
    rows.push(devBoardRow({ id: r.id, book_id: r.book_id, title: r.book?.title ?? '', revision: r.revision, status: r.status, elements: r.elements as unknown as Record<string, unknown> }, gate, VOICE_GUIDE))
  }
  return rows.sort((a, b) => a.title.localeCompare(b.title))
}
