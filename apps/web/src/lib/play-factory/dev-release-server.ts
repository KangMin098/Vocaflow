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
import { openBookRightsOk, playLicenseOk } from './play-license'
import { narrationStateOf } from './band-stock'
import { readPlayUsage, usageHasDevUse } from '@/lib/play-content/storyweaver-usage'
import { createHash } from 'node:crypto'
import { clearClips, evalOpenBook, usageMetaOf } from './open-book-eval'
import type { DevGate, OpenBookKind } from './open-book-gate'
import { NARRATION_AUDIT_HINT, narrationAuditGate } from './narration-audit'

const VOICE_GUIDE: Readonly<Record<string, string>> = (voiceIndex as { guide?: Record<string, string> }).guide ?? {}

const altTexts = (ills: unknown): string[] => (Array.isArray(ills) ? (ills as { alt?: unknown }[]).map((i) => (typeof i?.alt === 'string' ? i.alt : '')).filter(Boolean) : [])

/** 개발 발행 판정(계약 판 11) — 읽어 줄 책·그림 산책 관문 + (이끎이 있으면) 이끎 관문을 따로. gates = 통과한 관문. */
export type DevGateResult = GateResult & { kind: OpenBookKind; gates: DevGate[]; guide: GateResult | null }

/**
 * 개발 발행 관문(계약 판 11 · 보완 2026-12-22 오전 — 관문). 열기는 읽어 줄 책 관문(조건 일곱) 또는 그림 산책 관문이 정한다.
 * 이끎 관문(devReleaseGate)은 이끎이 있는 읽어 줄 책에만 따로 돌리고, 통과해야 gates 에 'guide' 가 든다 — 이끎 실패는 경고(열기는 막지 않음).
 * verifyFiles = 또렷한 벌 클립 파일을 받아 바이트 해시를 기록 sha256 과 대조(개발 발행 때). 재고·현황판은 기록 해시만.
 * audit = 낭독 듣기 판정 기록(계약 판 16 · narration-audit.ts) — 읽어 줄 책이면 읽어 줄 책 관문과 이끎 관문 모두 이 기록을 통과해야 한다.
 * 주지 않으면 narration.audit_missing 으로 실패(기록은 꾸러미 밖 파일 — 부르는 쪽이 읽어 넘긴다).
 */
export async function devGateFor(row: Pick<BundleRow, 'book_id' | 'revision' | 'elements'> & { elements_sha256?: string }, client: SupabaseClient, opts: { verifyFiles?: boolean; audit?: unknown } = {}): Promise<DevGateResult> {
  const { data: book, error } = await client.from('library_books').select('source,license,age_band,illustrations,curation_metadata').eq('id', row.book_id).single()
  if (error || !book) throw new Error('책을 찾지 못했다')
  const usageDevOk = usageHasDevUse(readPlayUsage(usageMetaOf(await catalogMeta(row.book_id, client), book as { source: string | null; curation_metadata: unknown })))
  const clipFileMismatch = opts.verifyFiles ? await clipFileMismatchOf(row.elements) : undefined
  const open = evalOpenBook(row.elements as unknown as Record<string, unknown>, { license_ok: openBookRightsOk(book.source as string | null, book.license as string | null), age_band: book.age_band as string | null, illustrations: book.illustrations }, usageDevOk, { clipFileMismatch })
  // 계약 판 16 — 읽어 줄 책은 듣기 판정 기록이 있어야 열린다(그림 산책은 낭독이 없어 보지 않는다).
  const audit = open.kind === 'read_aloud' ? narrationAuditGate(opts.audit ?? null, row.elements, row.elements_sha256 ?? bundleSha256(row.elements)) : null
  const openOk = open.ok && (audit?.ok ?? true)
  const openReasons = [...open.reasons, ...(audit?.reasons ?? [])]
  const gates: DevGate[] = openOk ? [open.kind] : []
  let guide: GateResult | null = null
  if (open.kind === 'read_aloud' && row.elements.guide) {
    const g = await guideGateFor(row, book, client)
    guide = audit && !audit.ok ? { ...g, ok: false, reasons: [...g.reasons, ...audit.reasons] } : g
    if (openOk && guide.ok) gates.push('guide')
  }
  const warnings = guide && !guide.ok ? guide.reasons.map((r) => `guide:${r}`) : guide?.warnings ?? []
  return { ok: openOk, reasons: openReasons, warnings, kind: open.kind, gates, guide }
}

/** 또렷한 벌 클립 파일 바이트 해시 ≠ 기록 sha256 인 클립의 문장 id(받지 못한 파일도 다름으로 센다). */
async function clipFileMismatchOf(elements: unknown): Promise<string[]> {
  const out: string[] = []
  for (const c of clearClips(elements)) {
    try {
      const res = await fetch(c.url)
      if (!res.ok) { out.push(c.id); continue }
      const h = createHash('sha256').update(Buffer.from(await res.arrayBuffer())).digest('hex')
      if (h !== c.sha256.toLowerCase()) out.push(c.id)
    } catch { out.push(c.id) }
  }
  return out
}

/** 이끎 관문(개발) — 운영 관문(guideGateFor)과 같은 입력(권리·쓰임·낱말·이야기 낱말 storyWords) + 영어 소리 클립. */
async function guideGateFor(row: Pick<BundleRow, 'book_id' | 'revision' | 'elements'>, book: { license: unknown; age_band: unknown; illustrations: unknown }, client: SupabaseClient): Promise<GateResult> {
  const g = row.elements.guide
  if (!g) return { ok: false, reasons: ['guide'] }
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

export interface DevReleaseStatus { id: string; revision: number; status: string; release: 'dev' | 'prod'; sha: string; gate: DevGateResult; records: ConfirmRecord[] }

/** 화면용 — 개발 발행 관문·현재 표시·확인 기록. 읽기만. */
export async function devReleaseStatus(id: string, client = createAdminClient() as unknown as SupabaseClient): Promise<DevReleaseStatus> {
  const row = await rowById(id, client)
  const el = row.elements as unknown as Record<string, unknown>
  return { id: row.id, revision: row.revision, status: row.status, release: el.release === 'dev' ? 'dev' : 'prod', sha: row.elements_sha256, gate: await devGateFor(row, client), records: confirmRecords(row.elements.guide, el) }
}

/**
 * 개발 발행·해제. expectedSha = 화면이 본 elements_sha256 — 저장 해시가 다르면 거부, 갱신도 같은 해시 조건(경합 시 0행 → 거부).
 * status·revision 은 바꾸지 않는다. 발행은 서버가 관문을 다시 판정한 뒤에만.
 * opts.audit = 듣기 판정 기록(계약 판 16). 관리 화면(route)은 기록을 읽지 않으므로 읽어 줄 책 발행은 narration.audit_missing 으로 거절된다 —
 * 기록 파일과 함께 발행하는 길은 scripts/play/open-books/read-aloud-release-r6.mts.
 */
export async function setDevRelease(id: string, expectedSha: string, action: DevReleaseAction, client = createAdminClient() as unknown as SupabaseClient, opts: { audit?: unknown } = {}): Promise<{ id: string; release: 'dev' | 'prod'; sha: string }> {
  const row = await rowById(id, client)
  const gate = action === 'release' ? await devGateFor(row, client, { verifyFiles: true, audit: opts.audit }) : null
  const plan = planDevRelease({ status: row.status, edition_id: row.edition_id, elements: row.elements as unknown as Record<string, unknown>, elements_sha256: row.elements_sha256 }, expectedSha, action, gate)
  if (!plan.ok) {
    const auditFail = plan.code === 'gate' && !!gate?.reasons.some((r) => r.startsWith('narration.audit_'))
    throw new DevReleaseError(auditFail ? `${plan.error} — ${NARRATION_AUDIT_HINT}` : plan.error, plan.code === 'conflict' ? 409 : 422)
  }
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
    // 이끎 현황판 — 통과 = 열리는 책 관문과 이끎 관문 모두(gates 에 'guide'). 이끎 실패 까닭은 reasons 로 올린다.
    try { const g = await devGateFor(r, client); gate = { ok: g.gates.includes('guide'), reasons: [...g.reasons, ...(g.guide && !g.guide.ok ? g.guide.reasons.map((x) => `guide:${x}`) : [])], warnings: g.guide?.ok ? g.guide.warnings ?? [] : [] } } catch (e) { gate = { ok: false, reasons: [`read_error:${e instanceof Error ? e.message : 'unknown'}`] } }
    rows.push(devBoardRow({ id: r.id, book_id: r.book_id, title: r.book?.title ?? '', revision: r.revision, status: r.status, elements: r.elements as unknown as Record<string, unknown> }, gate, VOICE_GUIDE))
  }
  return rows.sort((a, b) => a.title.localeCompare(b.title))
}
