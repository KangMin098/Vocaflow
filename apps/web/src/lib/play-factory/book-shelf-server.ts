// apps/web/src/lib/play-factory/book-shelf-server.ts
// 도서 선반 조회 — 카탈로그·은행·사전을 읽어 book-shelf.ts 의 순수 판단에 넘긴다. 쓰기 없음.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CONTENT_WORDS, UNIT_WORDS, type CurriculumUnit } from '@/app/kids/_data/content-words'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkPlayEdition, playEditionSha256, type PlayEditionArtifact, type PlayEditionCheck, type PlayEditionKind } from '@vocaflow/library-pipeline/story'
import { bundleSha256 } from './book-bundle-hash'
import { checkBookBundle, type BundleCheck, type PlayBookBundleElements } from './book-bundle'
import { PLAY_SHELF_LEVELS, PLAY_SHELF_TOPICS, measureBookFit, rankShelfCandidates, type BookFit, type ShelfCandidate, type ShelfCatalogRow } from './book-shelf'

/** 「그 레벨까지의 낱말」 — Play V0 아이 기준으로 사전 V1 이하 kid_safe 낱말을 함께 안다고 본다. */
export const PLAY_KNOWN_MAX_V = 1

export function playUnitIds(): CurriculumUnit[] {
  return Object.keys(UNIT_WORDS) as CurriculumUnit[]
}

function unitOf(unitId: string): { id: CurriculumUnit; words: readonly string[]; topics: readonly string[] } {
  if (!(unitId in UNIT_WORDS)) throw new Error(`알 수 없는 유닛: ${unitId}`)
  const id = unitId as CurriculumUnit
  return { id, words: UNIT_WORDS[id], topics: PLAY_SHELF_TOPICS[id] ?? [] }
}

export async function loadShelfCandidates(unitId: string, client = createAdminClient() as unknown as SupabaseClient): Promise<ShelfCandidate[]> {
  const unit = unitOf(unitId)
  const rows: ShelfCatalogRow[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client
      .from('library_seed_catalog')
      .select('source_id,title,sw:curation_meta->storyweaver')
      .eq('source', 'storyweaver')
      .in('curation_meta->storyweaver->>level', [...PLAY_SHELF_LEVELS])
      .order('source_id')
      .range(from, from + 999)
    if (error) throw new Error(`카탈로그를 읽지 못했다: ${error.message}`)
    rows.push(...((data ?? []) as unknown as ShelfCatalogRow[]))
    if (!data || data.length < 1000) break
  }
  const bank = new Map<string, string>()
  const { data: books, error } = await client.from('library_books').select('id,source_id').eq('source', 'storyweaver')
  if (error) throw new Error(`은행 책을 읽지 못했다: ${error.message}`)
  for (const book of books ?? []) bank.set(book.source_id as string, book.id as string)
  return rankShelfCandidates(unit, rows, bank)
}

export interface ShelfBookFit extends BookFit {
  bookId: string
  title: string
  license: string | null
  ageBand: string | null
}

export async function loadBookFit(bookId: string, unitId: string, client = createAdminClient() as unknown as SupabaseClient): Promise<ShelfBookFit> {
  const unit = unitOf(unitId)
  const { data: book, error } = await client.from('library_books').select('id,title,license,age_band').eq('id', bookId).single()
  if (error || !book) throw new Error('책을 찾지 못했다')
  const { data: vocab, error: vErr } = await client.from('library_book_vocabularies').select('lemma,frequency_in_book').eq('library_book_id', bookId).is('noise_kind', null)
  if (vErr) throw new Error(`책 낱말을 읽지 못했다: ${vErr.message}`)
  const words = (vocab ?? []).map((v) => ({ lemma: String(v.lemma ?? ''), frequency: Number(v.frequency_in_book ?? 0) })).filter((v) => v.lemma)
  const lemmas = [...new Set(words.map((w) => w.lemma.toLowerCase()))]
  const known = new Set<string>(Object.keys(CONTENT_WORDS))
  for (let i = 0; i < lemmas.length; i += 300) {
    const { data, error: dErr } = await client.from('shared_dictionary').select('word').in('word', lemmas.slice(i, i + 300)).lte('v_level', PLAY_KNOWN_MAX_V).eq('kid_safe', true)
    if (dErr) throw new Error(`사전을 읽지 못했다: ${dErr.message}`)
    for (const d of data ?? []) known.add(String(d.word).toLowerCase())
  }
  const fit = measureBookFit(words, known, unit.words, book.license as string | null)
  return { ...fit, bookId, title: book.title as string, license: book.license as string | null, ageBand: book.age_band as string | null }
}

// ── 판(edition): 검사 → 검수 대기 등록 · 검수 ─────────────────────────────────────────────

/** 판 본문 낱말 중 Play 범위(핵심 낱말 + V1 이하 kid_safe 사전)에 드는 것 — 검사에 쓰는 허용 집합. */
export async function playAllowedWords(texts: readonly string[], client = createAdminClient() as unknown as SupabaseClient): Promise<Set<string>> {
  const allowed = new Set<string>(Object.keys(CONTENT_WORDS))
  const candidates = new Set<string>()
  for (const text of texts) {
    for (const raw of text.toLowerCase().match(/[a-z']+/g) ?? []) {
      const w = raw.replace(/'s$/, '')
      candidates.add(w)
      if (w.endsWith('ies')) candidates.add(w.slice(0, -3) + 'y')
      if (w.endsWith('es')) candidates.add(w.slice(0, -2))
      if (w.endsWith('s')) candidates.add(w.slice(0, -1))
      if (w.endsWith('ed')) candidates.add(w.slice(0, -2)).add(w.slice(0, -1))
      if (w.endsWith('ing')) candidates.add(w.slice(0, -3)).add(w.slice(0, -3) + 'e')
    }
  }
  const list = [...candidates]
  for (let i = 0; i < list.length; i += 300) {
    const { data, error } = await client.from('shared_dictionary').select('word').in('word', list.slice(i, i + 300)).lte('v_level', PLAY_KNOWN_MAX_V).eq('kid_safe', true)
    if (error) throw new Error(`사전을 읽지 못했다: ${error.message}`)
    for (const d of data ?? []) allowed.add(String(d.word).toLowerCase())
  }
  return allowed
}

export interface EditionRow {
  id: string
  book_id: string
  kind: PlayEditionKind
  revision: number
  status: string
  target_unit: string
  artifact: PlayEditionArtifact
  artifact_sha256: string
  source_license: string
  created_by: string
  created_at: string
  review_note: string | null
}

export async function checkEditionAgainstBook(artifact: PlayEditionArtifact, client = createAdminClient() as unknown as SupabaseClient) {
  const { data: book, error } = await client.from('library_books').select('id,license,age_band,illustrations').eq('id', artifact.book_id).single()
  if (error || !book) throw new Error('원문 책을 찾지 못했다')
  const pageCount = Array.isArray(book.illustrations) ? book.illustrations.length : 0
  const allowed = await playAllowedWords([...artifact.pages.map((p) => p.text ?? ''), ...artifact.pages.flatMap((p) => p.point ?? [])], client)
  return checkPlayEdition(artifact, { allowed, pageCount, license: book.license as string | null, ageBand: book.age_band as string | null })
}

/** 검사를 통과한 판만 검수 대기(in_review)로 넣는다. 같은 내용 재제출은 기존 행(재실행 안전). */
export async function submitPlayEdition(actor: string, artifact: PlayEditionArtifact, client = createAdminClient() as unknown as SupabaseClient): Promise<{ edition: EditionRow | null; check: PlayEditionCheck }> {
  if (!(artifact.target_unit in UNIT_WORDS)) throw new Error(`알 수 없는 유닛: ${artifact.target_unit}`)
  const check = await checkEditionAgainstBook(artifact, client)
  if (!check.passed) return { edition: null, check }
  const { data, error } = await client.rpc('play_book_edition_submit', {
    p_actor: actor, p_book: artifact.book_id, p_kind: artifact.kind, p_unit: artifact.target_unit, p_artifact: artifact, p_hash: playEditionSha256(artifact),
  })
  if (error || !data) throw new Error(`판을 저장하지 못했다: ${error?.message ?? 'no data'}`)
  return { edition: data as EditionRow, check }
}

export async function listPlayEditions(client = createAdminClient() as unknown as SupabaseClient): Promise<(EditionRow & { book_title: string })[]> {
  const { data, error } = await client.from('play_book_editions').select('*, book:library_books(title)').order('created_at', { ascending: false }).limit(100)
  if (error) throw new Error(`판 목록을 읽지 못했다: ${error.message}`)
  return (data ?? []).map((row) => ({ ...(row as unknown as EditionRow), book_title: (row as { book?: { title?: string } }).book?.title ?? '' }))
}

export async function reviewPlayEdition(actor: string, id: string, decision: 'approved' | 'rejected', note: string, client = createAdminClient() as unknown as SupabaseClient): Promise<EditionRow> {
  const { data, error } = await client.rpc('play_book_edition_review', { p_actor: actor, p_id: id, p_decision: decision, p_note: note })
  if (error || !data) throw new Error(`검수를 저장하지 못했다: ${error?.message ?? 'no data'}`)
  return data as EditionRow
}

// ── 책 꾸러미(설계서 3.1) — 저장·검수는 play_book_bundle_save/review RPC(자기 검수 거부·개정 충돌 검사)

export interface BundleRow {
  id: string
  book_id: string
  edition_id: string | null
  revision: number
  status: string
  elements: PlayBookBundleElements
  elements_sha256: string
  created_by: string
  updated_at: string
  review_note: string | null
}

async function bundleContext(bookId: string, elements: PlayBookBundleElements, client: SupabaseClient) {
  const { data: book, error } = await client.from('library_books').select('id,illustrations').eq('id', bookId).single()
  if (error || !book) throw new Error('책을 찾지 못했다')
  const ills = Array.isArray(book.illustrations) ? (book.illustrations as { alt?: string }[]) : []
  const bookTexts = ills.map((i) => i.alt ?? '')
  const { count } = await client.from('play_book_editions').select('id', { count: 'exact', head: true }).eq('book_id', bookId).eq('status', 'approved')
  const allowed = await playAllowedWords([...bookTexts, elements?.talk_card?.answer_en ?? '', elements?.opening?.word ?? '', ...(elements?.words ?? [])], client)
  return { pageCount: ills.length, bookTexts, allowed, hasApprovedEdition: (count ?? 0) > 0 }
}

export async function checkBundleAgainstBook(bookId: string, elements: PlayBookBundleElements, client = createAdminClient() as unknown as SupabaseClient): Promise<BundleCheck> {
  return checkBookBundle(elements, await bundleContext(bookId, elements, client))
}

/** 검사 통과 시에만 저장. submit=true 면 검수 대기(in_review). expectedRevision 0 = 새 꾸러미. */
export async function savePlayBundle(actor: string, bookId: string, expectedRevision: number, elements: PlayBookBundleElements, submit: boolean, client = createAdminClient() as unknown as SupabaseClient): Promise<{ bundle: BundleRow | null; check: BundleCheck }> {
  const check = await checkBundleAgainstBook(bookId, elements, client)
  if (!check.passed) return { bundle: null, check }
  const { data, error } = await client.rpc('play_book_bundle_save', { p_actor: actor, p_book: bookId, p_edition: null, p_expected_revision: expectedRevision, p_elements: elements, p_hash: bundleSha256(elements), p_submit: submit })
  if (error || !data) throw new Error(`꾸러미를 저장하지 못했다: ${error?.message ?? 'no data'}`)
  return { bundle: data as BundleRow, check }
}

export async function listPlayBundles(client = createAdminClient() as unknown as SupabaseClient): Promise<(BundleRow & { book_title: string })[]> {
  const { data, error } = await client.from('play_book_bundles').select('*, book:library_books(title)').order('updated_at', { ascending: false }).limit(100)
  if (error) throw new Error(`꾸러미 목록을 읽지 못했다: ${error.message}`)
  return (data ?? []).map((row) => ({ ...(row as unknown as BundleRow), book_title: (row as { book?: { title?: string } }).book?.title ?? '' }))
}

export async function reviewPlayBundle(actor: string, id: string, revision: number, decision: 'approved' | 'rejected', note: string, client = createAdminClient() as unknown as SupabaseClient): Promise<BundleRow> {
  const { data, error } = await client.rpc('play_book_bundle_review', { p_actor: actor, p_id: id, p_revision: revision, p_decision: decision, p_note: note })
  if (error || !data) throw new Error(`꾸러미 검수를 저장하지 못했다: ${error?.message ?? 'no data'}`)
  return data as BundleRow
}

/** 꾸러미 편집용 — 책 쪽(보관 삽화 주소·원문 글). 쓰기 없음. */
export async function loadBundleBook(bookId: string, client = createAdminClient() as unknown as SupabaseClient): Promise<{ id: string; title: string; ageBand: string | null; pages: { image: string; text: string }[] }> {
  const { data, error } = await client.from('library_books').select('id,title,age_band,illustrations').eq('id', bookId).single()
  if (error || !data) throw new Error('책을 찾지 못했다')
  const ills = Array.isArray(data.illustrations) ? (data.illustrations as { url?: string; alt?: string; idx?: number }[]) : []
  return { id: data.id as string, title: data.title as string, ageBand: (data.age_band as string | null) ?? null, pages: [...ills].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0)).map((i) => ({ image: i.url ?? '', text: i.alt ?? '' })) }
}
