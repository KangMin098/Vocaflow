// apps/web/src/lib/admin/sourcing-runs.ts
// 소싱 요청 실행 기록(scripts/lcp/sourcing/runs/<id>/*) 정규화 — 순수 함수만. 파일 읽기는 sourcing-runs.server.ts.
// 파일이 없거나 일부 키가 빠져도 화면이 그릴 수 있는 모양으로 줄이고, 빠진 파일은 `missing` 에 남긴다.

export const SOURCING_RUN_FILES = ['request.json', 'candidates.json', 'selection.json', 'commit.json', 'status.json', 'report.md'] as const
export type SourcingRunFile = (typeof SOURCING_RUN_FILES)[number]

/** 실행 디렉터리 이름 — 영숫자로 시작하는 짧은 슬러그만. `..`·구분자·숨김 디렉터리는 거부한다. */
export function isSafeRunId(id: unknown): id is string {
  return typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id)
}

export interface SourcingRights {
  us: string | null
  kr: string | null
  license: string | null
  evidenceUrl: string | null
}
export interface SourcingCandidate {
  key: string
  title: string
  author: string | null
  bucket: 'ranked' | 'held' | 'rejected' | 'owned'
  score: number | null
  pop: number | null
  fit: number | null
  verdict: string | null
  reasons: string[]
  rights: SourcingRights | null
  ownedAs: string | null
  /** 읽히는 칸(0~11) — 후보 원천 행의 est_v_level(표본 본문의 95% 도달 칸 추정). null = 아직 못 잰 것 */
  readableV: number | null
}
export interface SourcingPick {
  key: string
  title: string
  why: string
  cautions: string[]
  author: string | null
  authorDeathYear: number | null
  license: string | null
  translator: string | null
  evidenceUrl: string | null
  sourceUrl: string | null
}
export interface SourcingBookStatus {
  status: string | null
  statusMessage: string | null
  chapterCount: number | null
  wordCount: number | null
  vLevel: number | null
  publishedAt: string | null
}
export interface SourcingBook {
  key: string
  title: string
  bookId: string | null
  source: string | null
  state: string | null
  snapshot: SourcingBookStatus | null
  live: SourcingBookStatus | null
}
export interface SourcingRunView {
  id: string
  utterance: string | null
  interpreted: Array<{ label: string; value: string }>
  generatedAt: string | null
  committedAt: string | null
  checkedAt: string | null
  sources: Array<{ source: string; status: string; fetched: number | null; reason: string | null }>
  candidates: SourcingCandidate[]
  selection: {
    picks: SourcingPick[]
    runnersUp: Array<{ key: string; title: string; reason: string }>
    overrodeRank: boolean
    overrideReason: string | null
  } | null
  books: SourcingBook[]
  report: string | null
  missing: SourcingRunFile[]
  errors: string[]
}

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const strs = (v: unknown): string[] => arr(v).map(str).filter((s): s is string => s !== null)

/** 외부 근거 링크는 http(s) 만 — `javascript:` 등은 버린다. */
export function safeHttpUrl(v: unknown): string | null {
  const s = str(v)
  if (!s) return null
  try {
    const u = new URL(s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null
  } catch {
    return null
  }
}

/** JSON 텍스트를 관대하게 읽는다 — 깨진 파일은 null + 오류 한 줄. */
export function parseRunJson(name: string, text: string | null | undefined, errors: string[]): unknown {
  if (text == null) return null
  try {
    return JSON.parse(text.replace(/^﻿/, ''))
  } catch {
    errors.push(`${name}: JSON 형식 오류`)
    return null
  }
}

const RANK_LABEL: Record<string, string> = { popularity: '인기순', score: '점수순', recent: '최신순', difficulty: '난도순' }
const AFTER_LABEL: Record<string, string> = { enqueue: 'LCP 큐 적재', report: '보고만', select: '선정까지' }

export function interpretRequest(raw: unknown): Array<{ label: string; value: string }> {
  const r = obj(raw)
  if (!r) return []
  const out: Array<{ label: string; value: string }> = []
  const push = (label: string, value: string | null) => value && out.push({ label, value })
  push('종류', str(r.kind))
  push('장르', strs(r.genres).join(', ') || null)
  push('대상', str(r.audience))
  const level = obj(r.level)
  const vMin = num(level?.vLevelMin)
  const vMax = num(level?.vLevelMax)
  push('V-Level', vMin == null && vMax == null ? null : `${vMin ?? '…'}–${vMax ?? '…'}`)
  const length = obj(r.length)
  const wMin = num(length?.minWords)
  const wMax = num(length?.maxWords)
  push('길이(낱말)', wMin == null && wMax == null ? null : `${wMin ?? '…'}–${wMax ?? '…'}`)
  const rank = str(r.rank)
  push('순위', rank ? RANK_LABEL[rank] ?? rank : null)
  push('권수', num(r.count)?.toString() ?? null)
  push('소스', typeof r.sources === 'string' ? (r.sources === 'auto' ? '자동' : r.sources) : strs(r.sources).join(', ') || null)
  const rights = obj(r.rights)
  if (rights) {
    const parts = [
      strs(rights.market).join('+') || null,
      rights.commercial === true ? '상업 이용' : rights.commercial === false ? '비상업' : null,
      rights.derivatives === true ? '변경 허용' : null,
      rights.allowShareAlike === true ? '동일조건 허용' : rights.allowShareAlike === false ? '동일조건 제외' : null,
    ].filter(Boolean)
    push('권리', parts.join(' · ') || null)
  }
  const exclude = obj(r.exclude)
  if (exclude) {
    const parts = [
      exclude.alreadyInLibrary === true ? '이미 보유 제외' : null,
      strs(exclude.authors).length ? `저자 ${strs(exclude.authors).join(', ')}` : null,
      strs(exclude.titles).length ? `제목 ${strs(exclude.titles).join(', ')}` : null,
    ].filter(Boolean)
    push('제외', parts.join(' · ') || null)
  }
  const after = str(r.after)
  push('이후', after ? AFTER_LABEL[after] ?? after : null)
  return out
}

function candidate(raw: unknown, bucket: SourcingCandidate['bucket']): SourcingCandidate | null {
  const c = obj(raw)
  const key = str(c?.key)
  if (!c || !key) return null
  const rights = obj(c.rights)
  const edition = obj(c.text_edition)
  return {
    key,
    title: str(c.title) ?? key,
    author: str(c.author),
    bucket,
    score: num(c.score),
    pop: num(c.pop),
    fit: num(c.fit),
    verdict: str(rights?.verdict) ?? (bucket === 'owned' ? 'owned' : null),
    reasons: [...strs(rights?.reasons), ...strs(c.fit_notes), ...strs(c.reasons), ...(str(c.reason) ? [str(c.reason)!] : [])],
    rights: rights
      ? {
          us: str(rights.us),
          kr: str(rights.kr),
          license: str(c.license) ?? str(rights.licenseClass),
          evidenceUrl: safeHttpUrl(edition?.source_url) ?? safeHttpUrl(c.source_url),
        }
      : null,
    ownedAs: str(c.owned_as),
    readableV: num(c.readable_from_v) ?? num(obj(c.seed_row)?.est_v_level) ?? num(c.est_v_level),
  }
}

function bookStatus(raw: unknown): SourcingBookStatus | null {
  const b = obj(raw)
  if (!b) return null
  return {
    status: str(b.status),
    statusMessage: str(b.status_message),
    chapterCount: num(b.chapter_count),
    wordCount: num(b.word_count),
    vLevel: num(b.book_v_level),
    publishedAt: str(b.published_at),
  }
}

export interface RawRunFiles {
  id: string
  files: Partial<Record<SourcingRunFile, string | null>>
}

export function normalizeSourcingRun({ id, files }: RawRunFiles): SourcingRunView {
  const errors: string[] = []
  const missing = SOURCING_RUN_FILES.filter((f) => files[f] == null)
  const request = obj(parseRunJson('request.json', files['request.json'], errors))
  const cand = obj(parseRunJson('candidates.json', files['candidates.json'], errors))
  const sel = obj(parseRunJson('selection.json', files['selection.json'], errors))
  const commit = obj(parseRunJson('commit.json', files['commit.json'], errors))
  const status = obj(parseRunJson('status.json', files['status.json'], errors))
  const req = request ?? obj(cand?.request)

  const candidates: SourcingCandidate[] = [
    ...arr(cand?.ranked).map((c) => candidate(c, 'ranked')),
    ...arr(cand?.held).map((c) => candidate(c, 'held')),
    ...arr(cand?.rejected).map((c) => candidate(c, 'rejected')),
    ...arr(cand?.already_owned).map((c) => candidate(c, 'owned')),
  ].filter((c): c is SourcingCandidate => c !== null)
  const titleOf = new Map(candidates.map((c) => [c.key, c.title]))

  const commitBooks = arr(commit?.books).map(obj).filter((b): b is Obj => b !== null)
  for (const b of commitBooks) if (str(b.key) && str(b.title)) titleOf.set(str(b.key)!, str(b.title)!)

  const selection = sel
    ? {
        picks: arr(sel.picks)
          .map(obj)
          .filter((p): p is Obj => p !== null && str(p.key) !== null)
          .map((p) => {
            const key = str(p.key)!
            const basis = obj(p.rights_basis)
            return {
              key,
              title: str(p.title) ?? titleOf.get(key) ?? key,
              why: str(p.why) ?? '',
              cautions: strs(p.cautions),
              author: str(basis?.author),
              authorDeathYear: num(basis?.author_death_year),
              license: str(basis?.license),
              translator: str(basis?.translator),
              evidenceUrl: safeHttpUrl(basis?.death_year_source_url),
              sourceUrl: safeHttpUrl(basis?.source_url),
            }
          }),
        runnersUp: arr(sel.runners_up)
          .map(obj)
          .filter((p): p is Obj => p !== null && str(p.key) !== null)
          .map((p) => ({ key: str(p.key)!, title: str(p.title) ?? titleOf.get(str(p.key)!) ?? str(p.key)!, reason: str(p.reason) ?? '' })),
        overrodeRank: sel.overrode_rank === true,
        overrideReason: str(sel.override_reason),
      }
    : null

  const snapById = new Map<string, SourcingBookStatus>()
  for (const b of arr(status?.books)) {
    const id = str(obj(b)?.id)
    const s = bookStatus(b)
    if (id && s) snapById.set(id, s)
  }
  const books: SourcingBook[] = commitBooks
    .filter((b) => str(b.key) || str(b.book_id))
    .map((b) => {
      const bookId = str(b.book_id)
      const key = str(b.key) ?? bookId!
      return {
        key,
        title: str(b.title) ?? titleOf.get(key) ?? key,
        bookId,
        source: str(b.source),
        state: str(b.state),
        snapshot: bookId ? snapById.get(bookId) ?? null : null,
        live: null,
      }
    })

  return {
    id,
    utterance: str(req?.utterance),
    interpreted: interpretRequest(req),
    generatedAt: str(cand?.generated_at),
    committedAt: str(commit?.committed_at),
    checkedAt: str(status?.checked_at),
    sources: arr(cand?.sources)
      .map(obj)
      .filter((s): s is Obj => s !== null && str(s.source) !== null)
      .map((s) => ({ source: str(s.source)!, status: str(s.status) ?? 'unknown', fetched: num(s.fetched), reason: str(s.reason) })),
    candidates,
    selection,
    books,
    report: files['report.md'] ?? null,
    missing,
    errors,
  }
}

/** 실행 목록은 최신(이름 역순) 먼저 — 디렉터리 이름이 YYYYMMDD- 로 시작한다. */
export function sortRunIds(ids: string[]): string[] {
  return ids.filter(isSafeRunId).sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function committedBookIds(runs: SourcingRunView[]): string[] {
  return [...new Set(runs.flatMap((r) => r.books.map((b) => b.bookId)).filter((id): id is string => !!id && UUID_RE.test(id)))]
}

export function attachLiveStatus(runs: SourcingRunView[], rows: unknown[]): SourcingRunView[] {
  const byId = new Map<string, SourcingBookStatus>()
  for (const row of rows) {
    const id = str(obj(row)?.id)
    const s = bookStatus(row)
    if (id && s) byId.set(id, s)
  }
  return runs.map((r) => ({ ...r, books: r.books.map((b) => ({ ...b, live: b.bookId ? byId.get(b.bookId) ?? null : null })) }))
}

/** RPC curriculum_supply() 행 중 도서(asset='book')의 칸별 발행 수. 모양이 다른 행은 건너뛴다. */
export function bookHeldByRung(rows: unknown): Record<number, number> {
  const out: Record<number, number> = {}
  for (const r of arr(rows)) {
    const o = obj(r)
    const level = num(o?.level)
    const published = typeof o?.published === 'string' ? Number(o.published) : num(o?.published)
    if (!o || o.asset !== 'book' || level == null || published == null || !Number.isFinite(published)) continue
    out[level] = (out[level] ?? 0) + published
  }
  return out
}
