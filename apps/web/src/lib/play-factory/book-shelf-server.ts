// apps/web/src/lib/play-factory/book-shelf-server.ts
// 도서 선반 조회 — 카탈로그·은행·사전을 읽어 book-shelf.ts 의 순수 판단에 넘긴다. 쓰기 없음.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CONTENT_WORDS, UNIT_WORDS, type CurriculumUnit } from '@/app/kids/_data/content-words'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkPlayEdition, playEditionSha256, type PlayEditionArtifact, type PlayEditionCheck, type PlayEditionKind } from '@vocaflow/library-pipeline/story'
import { bundleSha256 } from './book-bundle-hash'
import { checkBookBundle, wordlessTexts, type BundleCheck, type PlayBookBundleElements } from './book-bundle'
import { englishTokens, gatedStoryWords, storyWordLookups } from './guide-words'
import { guidePublishGate, guideTexts, type GateResult, type GuideReview, type PlayGuidePack } from './guide-pack'
import { pageNotesSha } from './dev-release'
import { hasSupersededAudio } from './book-question-pilot'
import { appendGuideReview, confirmPageNotes, guideContentRevision, inCSample, mergeGuideOnSave, similarityToTeacherNotes, type GuideReviewInput } from './guide-review'
import { PLAY_SHELF_LEVELS, PLAY_SHELF_TOPICS, measureBookFit, rankShelfCandidates, type BookFit, type ShelfCandidate, type ShelfCatalogRow } from './book-shelf'
import { playLicenseOk } from './play-license'
import { productionApprovalAudioError } from './audio-provenance'
import { knowledgeWords } from '../play-content/word-tokens'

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
    // 앎 판정(knowledgeWords) — 범위 허용 집합: 줄임꼴은 풀어 부분마다 사전에서 찾는다(book-bundle 검사와 같은 갈래).
    for (const w of knowledgeWords(text)) {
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
  // 글 없는 책(판 7)은 그림 설명이 낱말 근거다 — 허용·관문 낱말도 그 글에서 찾는다.
  const evidence = elements?.wordless ? wordlessTexts(elements.wordless, ills.length) : bookTexts
  const allowed = await playAllowedWords([...evidence, elements?.talk_card?.answer_en ?? '', elements?.opening?.word ?? '', ...(elements?.words ?? [])], client)
  return { pageCount: ills.length, bookTexts, allowed, hasApprovedEdition: (count ?? 0) > 0, storyWords: await loadStoryWords(evidence, client) }
}

export async function checkBundleAgainstBook(bookId: string, elements: PlayBookBundleElements, client = createAdminClient() as unknown as SupabaseClient): Promise<BundleCheck> {
  return checkBookBundle(elements, await bundleContext(bookId, elements, client))
}

export async function latestOriginalBundle(bookId: string, client = createAdminClient() as unknown as SupabaseClient): Promise<BundleRow | null> {
  const { data, error } = await client.from('play_book_bundles').select('*').eq('book_id', bookId).is('edition_id', null).order('revision', { ascending: false }).limit(1).maybeSingle()
  if (error) throw new Error('최신 꾸러미를 읽지 못했습니다.')
  return data as BundleRow | null
}

/** guide 를 바꿔 끼운 꾸러미. guide 가 없으면 키 자체를 뺀다(옛 꾸러미 바이트 보존). */
function withGuide(elements: PlayBookBundleElements, guide: PlayGuidePack | undefined): PlayBookBundleElements {
  const { guide: _old, ...rest } = elements
  void _old
  return guide ? { ...rest, guide } : rest
}

/** 저장된 책 원문 꾸러미 한 행(개정 일치) — 없으면 null. */
async function storedBundle(bookId: string, revision: number, client: SupabaseClient): Promise<BundleRow | null> {
  if (revision === 0) return null
  const { data, error } = await client.from('play_book_bundles').select('*').eq('book_id', bookId).is('edition_id', null).eq('revision', revision).maybeSingle()
  if (error) throw new Error(`저장된 꾸러미를 읽지 못했다: ${error.message}`)
  return (data as BundleRow | null) ?? null
}

/**
 * 검사 통과 시에만 저장. submit=true 면 검수 대기(in_review). expectedRevision 0 = 새 꾸러미.
 * guide 의 producer·reviews·contentRevision 은 서버가 정한다(mergeGuideOnSave — 클라이언트 값은 버린다).
 * guide 가 없던 꾸러미는 받은 그대로 저장된다. submit 때 guide 가 있으면 발행 관문을 통과해야 한다.
 */
export async function savePlayBundle(actor: string, bookId: string, expectedRevision: number, elements: PlayBookBundleElements, submit: boolean, client = createAdminClient() as unknown as SupabaseClient): Promise<{ bundle: BundleRow | null; check: BundleCheck; gate?: GateResult }> {
  const stored = await storedBundle(bookId, expectedRevision, client)
  const guide = mergeGuideOnSave(stored?.elements.guide, elements.guide, actor, expectedRevision + 1)
  const merged = withGuide(elements, guide)
  const check = await checkBundleAgainstBook(bookId, merged, client)
  if (!check.passed) return { bundle: null, check }
  let gate: GateResult | undefined
  if (submit && guide) {
    gate = await guideGateFor(bookId, merged, expectedRevision + 1, client, check)
    if (!gate.ok) return { bundle: null, check: { passed: false, issues: gate.reasons.map((r) => `이끎 발행 관문: ${r}`) }, gate }
  }
  const { data, error } = await client.rpc('play_book_bundle_save', { p_actor: actor, p_book: bookId, p_edition: null, p_expected_revision: expectedRevision, p_elements: merged, p_hash: bundleSha256(merged), p_submit: submit })
  if (error || !data) throw new Error(`꾸러미를 저장하지 못했다: ${error?.message ?? 'no data'}`)
  return { bundle: data as BundleRow, check, gate }
}

export async function listPlayBundles(client = createAdminClient() as unknown as SupabaseClient): Promise<(BundleRow & { book_title: string })[]> {
  const { data, error } = await client.from('play_book_bundles').select('*, book:library_books(title)').order('updated_at', { ascending: false }).limit(100)
  if (error) throw new Error(`꾸러미 목록을 읽지 못했다: ${error.message}`)
  return (data ?? []).map((row) => ({ ...(row as unknown as BundleRow), book_title: (row as { book?: { title?: string } }).book?.title ?? '' }))
}

export async function reviewPlayBundle(actor: string, id: string, revision: number, decision: 'approved' | 'rejected', note: string, client = createAdminClient() as unknown as SupabaseClient): Promise<BundleRow> {
  if (decision === 'approved') {
    const row = await bundleById(id, client)
    if (hasSupersededAudio(row.book_id, row.elements.motto_questions)) throw new Error('독립 검수에서 반려된 질문 음성을 교체한 뒤 다시 검수해 주세요.')
    // 소리 길 결정(PLAY_M7_DECISIONS 맨 위) — 운영(prod) 꾸러미 승인 = 운영 채널. Gemini · 출처 모름 소리는 막는다. 개발 발행(release 'dev')은 보지 않는다.
    const audioError = productionApprovalAudioError(row.elements)
    if (audioError) throw new Error(audioError)
    if (row.elements.guide) {
      const gate = await guideGateFor(row.book_id, row.elements, row.revision, client)
      if (!gate.ok) throw new Error(`이끎 발행 관문을 통과하지 못해 승인할 수 없습니다: ${gate.reasons.join(', ')}`)
    }
  }
  const { data, error } = await client.rpc('play_book_bundle_review', { p_actor: actor, p_id: id, p_revision: revision, p_decision: decision, p_note: note })
  if (error || !data) throw new Error(`꾸러미 검수를 저장하지 못했다: ${error?.message ?? 'no data'}`)
  return data as BundleRow
}

// ── 이끎 꾸러미(PLAY_GUIDE_PACK_CURATION_DESIGN §6·§7) — 검수 기록은 elements.guide.reviews(마이그레이션 없음) ──

async function bundleById(id: string, client: SupabaseClient): Promise<BundleRow> {
  const { data, error } = await client.from('play_book_bundles').select('*').eq('id', id).single()
  if (error || !data) throw new Error('꾸러미를 찾지 못했다')
  return data as BundleRow
}

/** 발행 관문 입력을 DB 에서 모아 guidePublishGate 를 부른다. 권리 = kids + CC BY(개작 가능) · 쓰임 = kids + 섬 1~6 · 낱말 = 꾸러미 검사 통과. */
export async function guideGateFor(bookId: string, elements: PlayBookBundleElements, bundleRevision: number, client = createAdminClient() as unknown as SupabaseClient, check?: BundleCheck): Promise<GateResult> {
  const g = elements.guide
  if (!g) return { ok: false, reasons: ['guide'] }
  const { data: book, error } = await client.from('library_books').select('license,age_band,illustrations').eq('id', bookId).single()
  if (error || !book) throw new Error('책을 찾지 못했다')
  const kids = book.age_band === 'kids'
  const wordsOk = (check ?? (await checkBundleAgainstBook(bookId, elements, client))).passed
  const pageCount = Array.isArray(book.illustrations) ? book.illustrations.length : undefined
  return guidePublishGate({
    guide: g,
    revision: guideContentRevision(g, bundleRevision),
    pageCount,
    rightsOk: kids && playLicenseOk(book.license as string | null),
    usageOk: kids && Number.isInteger(g.island) && g.island >= 1 && g.island <= 6,
    wordsOk,
    inCSample: inCSample(bookId),
    bookWords: altTexts(book.illustrations),
    storyWords: await loadStoryWords(altTexts(book.illustrations), client),
  })
}

const altTexts = (ills: unknown): string[] => (Array.isArray(ills) ? (ills as { alt?: unknown }[]).map((i) => (typeof i?.alt === 'string' ? i.alt : '')).filter(Boolean) : [])

/**
 * 책 쪽 글 낱말 중 이야기 낱말 관문(dictionary_kid_core)을 통과한 낱말 — 굴절(-s/-es/-ies)을 걷어 원형으로 찾는다.
 * 관문·편집기·개발 발행이 모두 이것을 쓴다(storyWords 를 빼면 coconuts 처럼 관문 통과 낱말도 story_word_ungated 로 막힌다).
 * 못 읽은 조각은 console.error 로 남기고 빈 채로 둔다(더 엄격하게 막힌다).
 */
export async function loadStoryWords(texts: readonly string[], client = createAdminClient() as unknown as SupabaseClient): Promise<string[]> {
  const tokens = texts.flatMap((t) => englishTokens(t))
  const lookups = storyWordLookups(tokens)
  const gated = new Set<string>()
  for (let i = 0; i < lookups.length; i += 500) {
    const r = await client.from('dictionary_kid_core').select('word').in('word', lookups.slice(i, i + 500))
    if (r.error) {
      // 삼키지 않는다 — 기록하고 이 조각은 빈 채로(더 엄격하게 막힌다) 계속한다.
      console.error(`[loadStoryWords] dictionary_kid_core 조회 실패(조각 ${i / 500 + 1}, 낱말 ${Math.min(500, lookups.length - i)}개): ${r.error.message}`)
      continue
    }
    for (const x of (r.data ?? []) as { word: unknown }[]) gated.add(String(x.word))
  }
  return gatedStoryWords(tokens, gated)
}

/** 화면용 — 저장된 꾸러미의 관문 결과·C 표본 여부. 읽기만. */
export async function guideStatus(id: string, client = createAdminClient() as unknown as SupabaseClient): Promise<{ gate: GateResult; inCSample: boolean; contentRevision: number | null }> {
  const row = await bundleById(id, client)
  const g = row.elements.guide
  return { gate: await guideGateFor(row.book_id, row.elements, row.revision, client), inCSample: inCSample(row.book_id), contentRevision: g ? guideContentRevision(g, row.revision) : null }
}

/** 교사 안내(usage_en) — 검수 때 유사도 계산에만 읽는다. 저장·반환하지 않는다. */
async function teacherNotes(bookId: string, client: SupabaseClient): Promise<string[]> {
  const { data, error } = await client.from('library_books').select('tg:curation_metadata->teacher_guide->usage_en').eq('id', bookId).single()
  if (error) throw new Error(`교사 안내를 읽지 못했다: ${error.message}`)
  const raw = (data as { tg?: unknown } | null)?.tg
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
}

/**
 * 이끎 검수 하나를 덧붙인다. actor = 인증된 관리자 id(라우트가 requireAdminApi 로 넘김). 개정이 다르면 거부.
 * 기록은 play_book_bundle_save 로 저장한다 — 꾸러미 revision 은 오르지만 guide 내용 개정(contentRevision)은 그대로라 검수가 유효하다.
 * 상태는 유지한다(draft·in_review 만 받는다 — 승인된 꾸러미를 되돌리지 않는다).
 */
export async function reviewPlayGuide(actor: string, id: string, bundleRevision: number, input: GuideReviewInput, client = createAdminClient() as unknown as SupabaseClient): Promise<{ bundle: BundleRow; review: GuideReview; similarity: { score: number; ok: boolean } }> {
  const row = await bundleById(id, client)
  if (row.edition_id) throw new Error('판에 붙은 꾸러미는 이 화면에서 검수하지 않습니다')
  if (row.revision !== bundleRevision) throw new Error('꾸러미가 그 사이 바뀌었습니다 — 다시 불러오세요')
  if (row.status !== 'draft' && row.status !== 'in_review') throw new Error('초안·검수 대기 꾸러미만 이끎 검수를 받습니다')
  const g = row.elements.guide
  if (!g) throw new Error('이끎 꾸러미가 없습니다')
  const sim = similarityToTeacherNotes(guideTexts(g), await teacherNotes(row.book_id, client))
  const out = appendGuideReview(g, input, { actor, at: new Date().toISOString(), bundleRevision: row.revision, similarity: sim })
  if ('error' in out) throw new Error(out.error)
  const elements = withGuide(row.elements, out.guide)
  const { data, error } = await client.rpc('play_book_bundle_save', { p_actor: actor, p_book: row.book_id, p_edition: null, p_expected_revision: row.revision, p_elements: elements, p_hash: bundleSha256(elements), p_submit: row.status === 'in_review' })
  if (error || !data) throw new Error(`이끎 검수를 저장하지 못했다: ${error?.message ?? 'no data'}`)
  return { bundle: data as BundleRow, review: out.review, similarity: { score: sim.score, ok: sim.ok } }
}

/**
 * 쪽 주석 확정(C5). actor = 인증된 관리자 id(라우트), 시각 = 서버 시각 — 본문의 confirmed_* 는 받지 않는다.
 * 저장된 꾸러미의 주석을 확정한다(편집 중인 주석은 먼저 저장). 확정은 내용 개정을 바꾸지 않아 검수가 유지된다.
 */
export async function confirmPlayGuideNotes(actor: string, id: string, bundleRevision: number, client = createAdminClient() as unknown as SupabaseClient): Promise<{ bundle: BundleRow }> {
  const row = await bundleById(id, client)
  if (row.edition_id) throw new Error('판에 붙은 꾸러미는 이 화면에서 확정하지 않습니다')
  if (row.revision !== bundleRevision) throw new Error('꾸러미가 그 사이 바뀌었습니다 — 다시 불러오세요')
  if (row.status !== 'draft' && row.status !== 'in_review') throw new Error('초안·검수 대기 꾸러미만 쪽 주석을 확정합니다')
  const g = row.elements.guide
  if (!g) throw new Error('이끎 꾸러미가 없습니다')
  const out = g.page_notes ? confirmPageNotes(g, { actor, at: new Date().toISOString(), notesSha: pageNotesSha(g.page_notes) }) : { error: '쪽 주석이 비어 있습니다 — 점을 찍고 저장하세요' }
  if ('error' in out) throw new Error(out.error)
  const elements = withGuide(row.elements, out.guide)
  const { data, error } = await client.rpc('play_book_bundle_save', { p_actor: actor, p_book: row.book_id, p_edition: null, p_expected_revision: row.revision, p_elements: elements, p_hash: bundleSha256(elements), p_submit: row.status === 'in_review' })
  if (error || !data) throw new Error(`쪽 주석 확정을 저장하지 못했다: ${error?.message ?? 'no data'}`)
  return { bundle: data as BundleRow }
}

/** 꾸러미 편집용 — 책 쪽(보관 삽화 주소·원문 글). 쓰기 없음. */
export async function loadBundleBook(bookId: string, client = createAdminClient() as unknown as SupabaseClient): Promise<{ id: string; title: string; ageBand: string | null; pages: { image: string; text: string }[]; storyWords: string[] }> {
  const { data, error } = await client.from('library_books').select('id,title,age_band,illustrations').eq('id', bookId).single()
  if (error || !data) throw new Error('책을 찾지 못했다')
  const ills = Array.isArray(data.illustrations) ? (data.illustrations as { url?: string; alt?: string; idx?: number }[]) : []
  const pages = [...ills].sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0)).map((i) => ({ image: i.url ?? '', text: i.alt ?? '' }))
  return { id: data.id as string, title: data.title as string, ageBand: (data.age_band as string | null) ?? null, pages, storyWords: await loadStoryWords(pages.map((p) => p.text), client) }
}
