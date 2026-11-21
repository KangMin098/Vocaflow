// packages/library-pipeline/src/textbook/source-ledger-load.ts
//
// **원천 원장 적재의 판단 — 순수 함수만.** DB 를 읽고 쓰는 것은 scripts/textbook/source-ledger-load.mjs 다.
// 표: supabase/migrations/20261117130000_source_ledger.sql (source_ledger · source_ledger_span)
// 지시: vocaflow-csat-redesign-20261114/S28_ORDER_A_ledger-tables-load.md §2-3
//
// 하는 일:
//   ① MANIFEST.json 에서 두 파일의 SHA-256 · 행 수를 읽는다(모양이 다르면 읽지 못했다고 돌려준다 — 추측해서 진행하지 않는다)
//   ② 줄 단위 JSON 을 읽는다(깨진 줄은 거부)
//   ③ 행을 표의 CHECK 와 같은 규칙으로 검사한다(DB 에 보내기 전에 거부될 행을 안다)
//   ④ 글(원장 행)과 구간을 한 묶음으로 엮고, 이미 있는 글은 건너뛰고, 구간이 빠진 글은 빠진 구간만 채운다
//   ⑤ 묶음을 500행 단위로 나눈다(글 하나의 묶음은 쪼개지 않는다)

export const LEDGER_FILE = 'ledger.ndjson'
export const SPAN_FILE = 'span.ndjson'
export const LOAD_BATCH_ROWS = 500

const DECISIONS = ['use', 'adapt', 'exclude', 'sentence_only']
const EXCLUDE_REASONS = ['too_easy', 'too_hard', 'no_thesis', 'fragment', 'dated', 'sensitive', 'promo', 'format_debris', 'duplicate', 'not_english_prose', 'other', 'unreliable']
const SENT_MODES = ['full', 'sections', 'head']
const GENRES = ['expository', 'argumentative', 'narrative', 'letter_notice', 'news_report', 'research_report', 'biography', 'other']
const DOMAINS = ['arts_culture', 'philosophy_ethics', 'history_anthropology', 'society_economy', 'psychology_cognition', 'science_nature', 'education_language', 'technology_media', 'daily_life', 'other']
const STRUCTURES = ['claim_support', 'myth_correction', 'phenomenon_cause', 'problem_solution', 'compare_contrast', 'process_sequence', 'experiment_finding', 'story_arc', 'description', 'other']
const LEVELS = ['below', 'M1', 'M2', 'H1', 'H2', 'H3', 'above']
const SELF_CONTAINED = ['yes', 'needs_trim', 'no']
const EDIT_NEEDS = ['none', 'light', 'adapt']
const CONFIDENCES = ['high', 'medium', 'low']

/** 표의 열(순서는 뜻이 없다). 파일에 이 밖의 열이 있으면 거부한다 — 조용히 버리지 않는다. */
export const LEDGER_COLUMNS = ['id', 'article_id', 'rubric_version', 'decision', 'exclude_reason', 'source_note', 'sent_mode', 'model', 'run_id', 'chunk_id', 'content_sha256', 'sent_content_sha256', 'result_sha256', 'near_content_fingerprint', 'representative_article_id', 'judged_at', 'created_at'] as const
export const SPAN_COLUMNS = ['id', 'ledger_id', 'span_index', 'para_from', 'para_to', 'passage', 'sentence_from', 'sentence_to', 'sentence_ids', 'genre', 'domain', 'topic_ko', 'keywords_en', 'structure', 'level', 'level_parts', 'item_types', 'textbook_use', 'self_contained', 'edit_need', 'flags', 'factual_check', 'quality', 'confidence', 'memo_ko', 'thesis_en', 'thesis_ko', 'adapt_notes_ko', 'deep', 'word_count', 'sentence_count', 'mean_sentence_words', 'mean_v', 'p75_v', 'v6_plus_share', 'benchmark_position', 'span_content_sha256', 'minhash', 'computed'] as const
/** 구간 줄이 글을 가리키는 데만 쓰는 열 — 표에는 없다. 넣기 전에 뗀다. */
export const SPAN_LINK_COLUMNS = ['article_id', 'rubric_version', 'content_sha256'] as const

export type Row = Record<string, unknown>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SHA = /^[0-9a-f]{64}$/
// S36: 재분할 토막의 판 이름 '1.1-sub' 도 받는다(표 CHECK 20261118050000 과 같은 꼴).
const RUBRIC = /^[0-9]+([.][0-9]+)?(-sub)?$/
const SENTENCE_ID = /^p[1-9][0-9]*\.s[1-9][0-9]*$/

const isStr = (v: unknown): v is string => typeof v === 'string'
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isObj = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStrArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr)
const absent = (v: unknown) => v === null || v === undefined
const filled = (v: unknown) => isStr(v) && v.trim().length > 0

function unknownColumns(row: Row, allowed: readonly string[]): string[] {
  return Object.keys(row).filter((k) => !allowed.includes(k)).map((k) => `모르는 열 ${k}`)
}

/** 원장 한 행이 표에 들어갈 수 있는가 — 빈 배열이면 통과. */
export function checkLedgerRow(row: Row): string[] {
  const why = unknownColumns(row, LEDGER_COLUMNS)
  if (!absent(row.id) && !(isStr(row.id) && UUID.test(row.id))) why.push('id 가 uuid 가 아니다')
  if (!(isStr(row.article_id) && UUID.test(row.article_id))) why.push('article_id 가 uuid 가 아니다')
  if (!(isStr(row.rubric_version) && RUBRIC.test(row.rubric_version))) why.push('rubric_version 꼴이 아니다')
  if (!(isStr(row.decision) && DECISIONS.includes(row.decision))) why.push('decision 이 허용 값이 아니다')
  if (!absent(row.exclude_reason) && !(isStr(row.exclude_reason) && EXCLUDE_REASONS.includes(row.exclude_reason))) why.push('exclude_reason 이 허용 값이 아니다')
  if (row.decision === 'exclude' ? absent(row.exclude_reason) : !absent(row.exclude_reason)) why.push('exclude 일 때만 exclude_reason 이 있어야 한다')
  if (!filled(row.source_note)) why.push('source_note 가 비었다')
  if (!(isStr(row.sent_mode) && SENT_MODES.includes(row.sent_mode))) why.push('sent_mode 가 허용 값이 아니다')
  if (!absent(row.model) && !isStr(row.model)) why.push('model 이 글자가 아니다')
  if (!isStr(row.run_id)) why.push('run_id 가 없다')
  if (!isStr(row.chunk_id)) why.push('chunk_id 가 없다')
  for (const k of ['content_sha256', 'sent_content_sha256', 'result_sha256']) {
    if (!(isStr(row[k]) && SHA.test(row[k] as string))) why.push(`${k} 가 sha256 꼴이 아니다`)
  }
  if (!isObj(row.near_content_fingerprint)) why.push('near_content_fingerprint 가 객체가 아니다')
  if (!absent(row.representative_article_id) && !(isStr(row.representative_article_id) && UUID.test(row.representative_article_id))) why.push('representative_article_id 가 uuid 가 아니다')
  if (!(isStr(row.judged_at) && Number.isFinite(Date.parse(row.judged_at)))) why.push('judged_at 이 시각이 아니다')
  if (!absent(row.created_at) && !(isStr(row.created_at) && Number.isFinite(Date.parse(row.created_at)))) why.push('created_at 이 시각이 아니다')
  return why
}

/** 구간 한 행이 표에 들어갈 수 있는가(글을 가리키는 열은 허용) — 빈 배열이면 통과. */
export function checkSpanRow(row: Row): string[] {
  const why = unknownColumns(row, [...SPAN_COLUMNS, ...SPAN_LINK_COLUMNS])
  if (!absent(row.id) && !(isStr(row.id) && UUID.test(row.id))) why.push('id 가 uuid 가 아니다')
  if (!(isInt(row.span_index) && row.span_index >= 0)) why.push('span_index 가 0 이상의 정수가 아니다')
  if (!(isInt(row.para_from) && row.para_from > 0)) why.push('para_from 이 1 이상의 정수가 아니다')
  if (!(isInt(row.para_to) && isInt(row.para_from) && row.para_to >= row.para_from)) why.push('para_to 가 para_from 보다 작다')
  if (typeof row.passage !== 'boolean') why.push('passage 가 참/거짓이 아니다')
  if (!(isStr(row.sentence_from) && SENTENCE_ID.test(row.sentence_from))) why.push('sentence_from 꼴이 아니다')
  if (!(isStr(row.sentence_to) && SENTENCE_ID.test(row.sentence_to))) why.push('sentence_to 꼴이 아니다')
  if (!(isStrArray(row.sentence_ids) && row.sentence_ids.length > 0)) why.push('sentence_ids 가 비었다')
  if (!(isStr(row.genre) && GENRES.includes(row.genre))) why.push('genre 가 허용 값이 아니다')
  if (!(isStr(row.domain) && DOMAINS.includes(row.domain))) why.push('domain 이 허용 값이 아니다')
  if (!isStr(row.topic_ko)) why.push('topic_ko 가 없다')
  if (!(isStrArray(row.keywords_en) && row.keywords_en.length >= 3 && row.keywords_en.length <= 6)) why.push('keywords_en 이 3~6개가 아니다')
  if (!(isStr(row.structure) && STRUCTURES.includes(row.structure))) why.push('structure 가 허용 값이 아니다')
  if (!(isStr(row.level) && LEVELS.includes(row.level))) why.push('level 이 허용 값이 아니다')
  if (!isObj(row.level_parts)) why.push('level_parts 가 객체가 아니다')
  if (!isObj(row.item_types)) why.push('item_types 가 객체가 아니다')
  if (!(isStrArray(row.textbook_use) && row.textbook_use.length > 0)) why.push('textbook_use 가 비었다')
  if (!(isStr(row.self_contained) && SELF_CONTAINED.includes(row.self_contained))) why.push('self_contained 가 허용 값이 아니다')
  if (!(isStr(row.edit_need) && EDIT_NEEDS.includes(row.edit_need))) why.push('edit_need 가 허용 값이 아니다')
  if (row.flags !== undefined && !isStrArray(row.flags)) why.push('flags 가 글자 배열이 아니다')
  if (row.factual_check !== undefined && !Array.isArray(row.factual_check)) why.push('factual_check 가 배열이 아니다')
  if (!(isInt(row.quality) && row.quality >= 1 && row.quality <= 5)) why.push('quality 가 1~5 가 아니다')
  if (!(isStr(row.confidence) && CONFIDENCES.includes(row.confidence))) why.push('confidence 가 허용 값이 아니다')
  if (!isStr(row.memo_ko)) why.push('memo_ko 가 없다')
  for (const k of ['thesis_en', 'thesis_ko', 'adapt_notes_ko']) if (!absent(row[k]) && !isStr(row[k])) why.push(`${k} 가 글자가 아니다`)
  if (!absent(row.deep) && !isObj(row.deep)) why.push('deep 이 객체가 아니다')
  if (!(isInt(row.word_count) && row.word_count > 0)) why.push('word_count 가 1 이상의 정수가 아니다')
  if (!(isInt(row.sentence_count) && row.sentence_count > 0)) why.push('sentence_count 가 1 이상의 정수가 아니다')
  if (!(isNum(row.mean_sentence_words) && row.mean_sentence_words > 0)) why.push('mean_sentence_words 가 0 보다 크지 않다')
  if (!absent(row.mean_v) && !isNum(row.mean_v)) why.push('mean_v 가 수가 아니다')
  if (!absent(row.p75_v) && !isInt(row.p75_v)) why.push('p75_v 가 정수가 아니다')
  if (!absent(row.v6_plus_share) && !(isNum(row.v6_plus_share) && row.v6_plus_share >= 0 && row.v6_plus_share <= 1)) why.push('v6_plus_share 가 0~1 이 아니다')
  if (!isObj(row.benchmark_position)) why.push('benchmark_position 이 객체가 아니다')
  if (!(isStr(row.span_content_sha256) && SHA.test(row.span_content_sha256))) why.push('span_content_sha256 이 sha256 꼴이 아니다')
  // bigint[] — JSON 의 수는 2^53 을 넘으면 값이 바뀐다. 안전한 정수나 숫자 글자만 받는다.
  const hashOk = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v)) || (isStr(v) && v.length > 0 && v.length <= 19 && [...v].every((c, i) => (c >= '0' && c <= '9') || (i === 0 && c === '-' && v.length > 1)))
  if (!(Array.isArray(row.minhash) && row.minhash.length === 128 && row.minhash.every(hashOk))) why.push('minhash 가 정수 128개가 아니다')
  if (!isObj(row.computed)) why.push('computed 가 객체가 아니다')
  if (row.passage === true && !(isInt(row.word_count) && row.word_count >= 80 && isInt(row.sentence_count) && row.sentence_count >= 4)) why.push('지문인데 80낱말 · 4문장에 못 미친다')
  if (row.passage === false && isStrArray(row.textbook_use) && !row.textbook_use.every((u) => u === 'syntax' || u === 'vocab')) why.push('지문이 아닌데 textbook_use 에 syntax · vocab 밖의 값이 있다')
  if (row.edit_need === 'adapt' && !(absent(row.deep) && filled(row.thesis_en) && filled(row.thesis_ko) && filled(row.adapt_notes_ko))) why.push('adapt 인데 논지 · 고칠 점이 비었거나 deep 이 있다')
  return why
}

export interface NdjsonRead {
  rows: Row[]
  /** 읽지 못한 줄 — 줄 번호(1부터)와 이유. */
  broken: { line: number; reason: string }[]
}

/** 줄 단위 JSON. 빈 줄은 센다고 치지 않는다. 한 줄이 객체가 아니면 깨진 줄이다. */
export function parseNdjson(text: string): NdjsonRead {
  const out: NdjsonRead = { rows: [], broken: [] }
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? ''
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw
    if (line.trim() === '') continue
    try {
      const v: unknown = JSON.parse(line)
      if (isObj(v)) out.rows.push(v)
      else out.broken.push({ line: i + 1, reason: '객체가 아니다' })
    } catch {
      out.broken.push({ line: i + 1, reason: 'JSON 이 깨졌다' })
    }
  }
  return out
}

export interface ManifestFile {
  sha256: string
  rows: number
}
export type ManifestRead = { ok: true; ledger: ManifestFile; span: ManifestFile } | { ok: false; reason: string }

const ROW_KEYS = ['rows', 'row_count', 'lines', 'count']
const SHA_KEYS = ['sha256', 'sha', 'file_sha256']
const NAME_KEYS = ['file', 'name', 'path']

function asManifestFile(v: unknown): ManifestFile | null {
  if (!isObj(v)) return null
  const sha = SHA_KEYS.map((k) => v[k]).find((x) => isStr(x) && SHA.test(x.toLowerCase())) as string | undefined
  const rows = ROW_KEYS.map((k) => v[k]).find((x) => isInt(x) && x >= 0) as number | undefined
  return sha !== undefined && rows !== undefined ? { sha256: sha.toLowerCase(), rows } : null
}

/**
 * MANIFEST.json 에서 두 파일의 SHA-256 · 행 수를 찾는다. 받는 모양:
 *   { files: { "ledger.ndjson": { sha256, rows }, "span.ndjson": {…} } }
 *   { files: [ { file|name|path: "ledger.ndjson", sha256, rows }, … ] }
 *   { ledger: { sha256, rows }, span: { sha256, rows } }
 * 행 수는 rows · row_count · lines · count, 해시는 sha256 · sha · file_sha256 가운데 하나.
 * 어느 것도 아니면 읽지 못했다고 돌려준다 — 적재는 진행하지 않는다.
 */
export function readManifest(manifest: unknown): ManifestRead {
  if (!isObj(manifest)) return { ok: false, reason: 'MANIFEST 가 객체가 아니다' }
  const pick = (file: string, short: string): ManifestFile | null => {
    const files = manifest.files
    if (isObj(files)) {
      const hit = asManifestFile(files[file]) ?? asManifestFile(files[short])
      if (hit) return hit
    }
    if (Array.isArray(files)) {
      for (const f of files) {
        if (!isObj(f)) continue
        const named = NAME_KEYS.some((k) => isStr(f[k]) && ((f[k] as string) === file || (f[k] as string).endsWith(`/${file}`) || (f[k] as string).endsWith(`\\${file}`)))
        if (named) {
          const hit = asManifestFile(f)
          if (hit) return hit
        }
      }
    }
    return asManifestFile(manifest[file]) ?? asManifestFile(manifest[short])
  }
  const ledger = pick(LEDGER_FILE, 'ledger')
  const span = pick(SPAN_FILE, 'span')
  if (!ledger || !span) return { ok: false, reason: `MANIFEST 에서 ${!ledger ? LEDGER_FILE : SPAN_FILE} 의 sha256 · 행 수를 찾지 못했다` }
  return { ok: true, ledger, span }
}

export const ledgerIdentity = (row: Row) => `${String(row.article_id).toLowerCase()}|${String(row.rubric_version)}|${String(row.content_sha256)}`

/** DB 에 이미 있는 원장 행 하나 — 유일 키, 그 id, 이미 든 구간 번호, 결과 해시. */
export interface ExistingLedger {
  id: string
  identity: string
  result_sha256: string
  spanIndexes: readonly number[]
}

/** 넣을 묶음 하나 — 글 한 편과 그 구간. ledger 가 null 이면 글은 이미 있고 빠진 구간만 채운다. */
export interface LoadBundle {
  identity: string
  article_id: string
  ledger: Row | null
  spans: Row[]
}

export interface Rejected {
  article_id: string | null
  /** ledger = 글 행 때문 · span = 구간 행 때문 · link = 구간이 가리키는 글이 없거나 둘 이상. */
  kind: 'ledger' | 'span' | 'link'
  reasons: string[]
}

export interface LoadPlan {
  /** 새로 넣는 글(구간과 함께). */
  insert: LoadBundle[]
  /** 글은 이미 있고 구간이 빠져 있어 빠진 구간만 넣는 글(앞 실행이 중간에 끊긴 자리). */
  fill: LoadBundle[]
  /** 이미 다 들어 있어 건너뛰는 글 수. */
  skipped: number
  /** 건너뛴 글 가운데 DB 의 결과 해시가 파일과 다른 글(덮어쓰지 않는다 · 알리기만). */
  skippedDifferent: string[]
  /** 거부 — 글 단위(그 글의 구간도 함께 빠진다)와 주인 없는 구간. */
  rejected: Rejected[]
  /** 구간이 0개인 채 들어가는 글 수(표는 허용한다 · 알리기만). */
  withoutSpans: number
  rows: { ledger: number; span: number }
}

export interface PlanInput {
  ledger: readonly Row[]
  spans: readonly Row[]
  /** library_articles 에 실제로 있는 글 id(소문자). */
  knownArticles: ReadonlySet<string>
  existing: readonly ExistingLedger[]
  /** id 가 없는 원장 행에 줄 id. */
  newId: () => string
}

const lower = (v: unknown) => String(v).toLowerCase()

/**
 * 무엇을 넣고 · 건너뛰고 · 거부할지 정한다. 규칙:
 *   - 글 행이 검사에 걸리거나 · 글이 library_articles 에 없거나 · 같은 유일 키가 파일에 두 번이면 그 글을 통째로 거부.
 *   - 구간 하나라도 검사에 걸리면 그 글을 통째로 거부(글만 들어가고 구간이 빠지는 일이 없게).
 *   - 구간은 ledger_id(= 글 행의 id) 로, 없으면 article_id(+ rubric_version · content_sha256) 로 글을 찾는다. 글이 하나로 정해지지 않으면 거부.
 *   - 유일 키가 DB 에 있으면 건너뛴다. 단 파일의 구간 가운데 DB 에 없는 번호가 있으면 그 구간만 채운다.
 */
export function planLoad(input: PlanInput): LoadPlan {
  const plan: LoadPlan = { insert: [], fill: [], skipped: 0, skippedDifferent: [], rejected: [], withoutSpans: 0, rows: { ledger: 0, span: 0 } }
  const seen = new Map<string, number>()
  for (const row of input.ledger) seen.set(ledgerIdentity(row), (seen.get(ledgerIdentity(row)) ?? 0) + 1)

  interface Entry { row: Row; identity: string; spans: Row[]; bad: string[]; badSpans: string[] }
  const entries: Entry[] = []
  const byId = new Map<string, Entry>()
  const byArticle = new Map<string, Entry[]>()
  for (const row of input.ledger) {
    const identity = ledgerIdentity(row)
    const bad = checkLedgerRow(row)
    if ((seen.get(identity) ?? 0) > 1) bad.push('같은 유일 키가 파일에 두 번 이상 있다')
    if (isStr(row.article_id) && UUID.test(row.article_id) && !input.knownArticles.has(lower(row.article_id))) bad.push('library_articles 에 없는 글이다')
    if (isStr(row.representative_article_id) && UUID.test(row.representative_article_id) && !input.knownArticles.has(lower(row.representative_article_id))) bad.push('representative_article_id 가 library_articles 에 없다')
    const entry: Entry = { row, identity, spans: [], bad, badSpans: [] }
    entries.push(entry)
    if (isStr(row.id)) byId.set(lower(row.id), entry)
    const list = byArticle.get(lower(row.article_id)) ?? []
    list.push(entry)
    byArticle.set(lower(row.article_id), list)
  }

  for (const span of input.spans) {
    let owner: Entry | undefined
    if (isStr(span.ledger_id) && byId.has(lower(span.ledger_id))) owner = byId.get(lower(span.ledger_id))
    else if (isStr(span.article_id)) {
      const candidates = (byArticle.get(lower(span.article_id)) ?? []).filter(
        (e) => (absent(span.rubric_version) || span.rubric_version === e.row.rubric_version) && (absent(span.content_sha256) || span.content_sha256 === e.row.content_sha256),
      )
      if (candidates.length === 1) owner = candidates[0]
    }
    if (!owner) {
      plan.rejected.push({ article_id: isStr(span.article_id) ? span.article_id : null, kind: 'link', reasons: [`구간 ${String(span.span_index)} 이 가리키는 글이 파일에 없거나 하나로 정해지지 않는다`] })
      continue
    }
    const why = checkSpanRow(span)
    if (owner.spans.some((s) => s.span_index === span.span_index)) why.push('같은 글에 같은 span_index 가 두 번 있다')
    if (why.length) owner.badSpans.push(...why.map((w) => `구간 ${String(span.span_index)}: ${w}`))
    owner.spans.push(span)
  }

  const existing = new Map(input.existing.map((e) => [e.identity, e]))
  for (const entry of entries) {
    const article = isStr(entry.row.article_id) ? entry.row.article_id : null
    if (entry.bad.length) {
      plan.rejected.push({ article_id: article, kind: 'ledger', reasons: entry.bad })
      continue
    }
    if (entry.badSpans.length) {
      plan.rejected.push({ article_id: article, kind: 'span', reasons: entry.badSpans })
      continue
    }
    const had = existing.get(entry.identity)
    const strip = (span: Row, ledgerId: string): Row => {
      // 묶음 넣기는 행마다 열이 같아야 한다(빠진 열은 기본값이 아니라 NULL 로 간다) — 그래서 모든 열을 채운다.
      const out: Row = {}
      for (const k of SPAN_COLUMNS) out[k] = span[k] ?? null
      out.id = isStr(span.id) ? span.id : input.newId()
      out.flags = span.flags ?? []
      out.factual_check = span.factual_check ?? []
      out.ledger_id = ledgerId
      return out
    }
    const ordered = [...entry.spans].sort((a, b) => (a.span_index as number) - (b.span_index as number))
    if (had) {
      const missing = ordered.filter((s) => !had.spanIndexes.includes(s.span_index as number))
      if (had.result_sha256 !== entry.row.result_sha256) plan.skippedDifferent.push(article ?? '')
      if (missing.length === 0 || had.result_sha256 !== entry.row.result_sha256) {
        plan.skipped++
        continue
      }
      // 빠진 구간은 DB 에 있는 글 행의 id 에 건다(파일의 ledger_id 가 아니라).
      plan.fill.push({ identity: entry.identity, article_id: article ?? '', ledger: null, spans: missing.map((s) => strip(s, had.id)) })
      plan.rows.span += missing.length
      continue
    }
    const id = isStr(entry.row.id) ? entry.row.id : input.newId()
    const ledger: Row = {}
    // created_at 은 넣은 시각이다 — 파일 값을 쓰지 않고 DB 기본값에 맡긴다. 나머지 열은 모두 채운다(없으면 NULL).
    for (const k of LEDGER_COLUMNS) if (k !== 'created_at') ledger[k] = entry.row[k] ?? null
    ledger.id = id
    if (ordered.length === 0) plan.withoutSpans++
    plan.insert.push({ identity: entry.identity, article_id: article ?? '', ledger, spans: ordered.map((s) => strip(s, id)) })
    plan.rows.ledger++
    plan.rows.span += ordered.length
  }
  return plan
}

const bundleRows = (b: LoadBundle) => (b.ledger ? 1 : 0) + b.spans.length

/** 묶음을 size 행 단위로 나눈다. 글 하나의 묶음은 쪼개지 않는다(혼자 size 를 넘으면 혼자 한 단위). */
export function batchBundles(bundles: readonly LoadBundle[], size: number = LOAD_BATCH_ROWS): LoadBundle[][] {
  const out: LoadBundle[][] = []
  let cur: LoadBundle[] = []
  let n = 0
  for (const b of bundles) {
    const rows = bundleRows(b)
    if (cur.length > 0 && n + rows > size) {
      out.push(cur)
      cur = []
      n = 0
    }
    cur.push(b)
    n += rows
  }
  if (cur.length > 0) out.push(cur)
  return out
}

/** 값별 개수(분포) — 확인용. */
export function tally(rows: readonly Row[], column: string): Record<string, number> {
  const out: Record<string, number> = {}
  for (const r of rows) {
    const k = absent(r[column]) ? '(없음)' : String(r[column])
    out[k] = (out[k] ?? 0) + 1
  }
  return out
}
