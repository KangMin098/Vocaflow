// apps/web/src/lib/library/sourcing/plan.ts
// S1 탐색 → S2 권리 → S3 묶기 → S4 점수. 외부 fetcher·기존 보유·시각을 주입받는다(DB 쓰기 없음).
// 설계 §4

import type { AnySeedSource, FetchBatchParams, SeedRow, SourceFetcher } from '../seed-fetchers/types'
import {
  classifyTranslationRights,
  standardEbooksUnresolvedContributorSlugs,
} from '@vocaflow/library-pipeline/translation-rights'

import { routeSource } from './genre-map'
import type { OpenLibrarySignals } from './open-library'
import type { SourcingRequest } from './request'
import { rightsVerdict, type RightsVerdict } from './rights'
import { ADULT_ONLY, combinedScore, fitScore, percentiles } from './score'
import { EDITION_PRIORITY, TEXT_EDITION_SOURCES, normalizeWorkTitle, workKey } from './work-key'

/** 소스가 거는 라이선스 — 소스 운영 정책 기준(책마다 표기가 없는 소스). null = 판정 불가 */
export const SOURCE_LICENSE: Record<AnySeedSource, string | null> = {
  gutenberg: 'Public domain in the USA.',
  standard_ebooks: 'PD-US',
  lit2go: 'PD-US',
  librivox: 'PD-US',
  storyweaver: 'CC BY 4.0',
  wikibooks: 'CC BY-SA 3.0',
  simple_wikipedia: 'CC BY-SA 4.0',
  pressbooks: null, // 책마다 다름 — 개별 확인 전 판정 불가
  gdl: null, // 책마다 다름 — row.license 로 판정(없으면 표기 없음 → reject)
  book_dash: 'CC BY 4.0',
  bloom: null, // 책마다 다름 — row.license
}

/** popularity_rank 가 순위(1=가장 인기)인 소스. 나머지(Gutendex download_count)는 클수록 인기. */
export const POPULARITY_IS_RANK = new Set<AnySeedSource>(['standard_ebooks', 'storyweaver'])

/** SE 기여자 조각(번역자 또는 미확인 삽화가) — 기존 번역 권리 모듈 재사용. 삽화가일 수 있어 보수적(hold). */
export function seTranslators(row: Pick<SeedRow, 'source' | 'source_id'>): Array<{ name: string; death_year: number | null }> {
  if (row.source !== 'standard_ebooks') return []
  return standardEbooksUnresolvedContributorSlugs(row.source_id).map((slug) => ({
    name: slug
      .split('-')
      .map((w) => (w.length ? w[0]!.toUpperCase() + w.slice(1) : w))
      .join(' '),
    death_year: null,
  }))
}

export interface SourceReport {
  source: AnySeedSource
  status: 'ok' | 'skipped' | 'error'
  fetched: number
  reason: string | null
}

export interface Edition {
  source: AnySeedSource
  source_id: string
  title: string
  author: string | null
  source_url: string | null
  cover_url: string | null
  popularity_raw: number | null
  pop: number | null
}

export interface WorkCandidate {
  key: string
  title: string
  author: string | null
  author_birth_year: number | null
  author_death_year: number | null
  translators: Array<{ name: string; death_year: number | null }>
  subjects: string[]
  genre: string | null
  text_edition: Edition
  other_editions: Edition[]
  audio_pair: Edition | null
  pop: number | null
  fit: number
  score: number
  fit_notes: string[]
  rights: RightsVerdict
  license: string
  /** Open Library 메타데이터(점수·권리 판정에 쓰지 않음). null=못 찾음 · {error}=조회 실패 · undefined=조회 대상 아님 */
  open_library?: OpenLibrarySignals | null | { error: string }
  /** 원천 행 — commit 단계가 seed catalog 에 그대로 upsert */
  seed_row: SeedRow
}

export interface PlanResult {
  generated_at: string
  request: SourcingRequest
  sources: SourceReport[]
  ranked: WorkCandidate[]
  held: WorkCandidate[]
  already_owned: Array<{ key: string; title: string; author: string | null; owned_as: string }>
  /** 메타데이터 조회(Open Library) 결과 요약 */
  signals?: Array<{ name: 'open_library'; looked_up: number; found: number; failed: number }>
  rejected: { total: number; by_reason: Record<string, number>; top: Array<{ title: string; author: string | null; reasons: string[] }> }
}

export interface PlanDeps {
  fetchers: Partial<Record<AnySeedSource, SourceFetcher>>
  /** 작품 키 → 보유 표기('library_books:published' 등) */
  owned: Map<string, string>
  now: Date
  timeoutMs?: number
  /** 소스당 최대 수집 수 */
  perSourceCap?: number
  /** Open Library 메타 조회(선택). 통과·보류 각 상위 count×3 작품에만, 실패는 작품별로 기록하고 진행 */
  openLibrary?: (title: string, author: string | null) => Promise<OpenLibrarySignals | null>
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout ${ms}ms — ${label}`)), ms)
    p.then(
      (v) => {
        clearTimeout(t)
        resolve(v)
      },
      (e: unknown) => {
        clearTimeout(t)
        reject(e instanceof Error ? e : new Error(String(e)))
      },
    )
  })
}

async function collect(
  source: AnySeedSource,
  fetcher: SourceFetcher,
  paramSets: Array<Partial<FetchBatchParams>>,
  target: number,
  timeoutMs: number,
): Promise<SeedRow[]> {
  const rows = new Map<string, SeedRow>()
  // 목록(파라미터 묶음)마다 target 만큼 — 첫 목록이 예산을 다 쓰면 둘째 목록(예: 단편 'shorts')이 안 불렸다
  for (const ps of paramSets) {
    let offset = 0
    let seen = 0
    for (let page = 0; page < 10 && seen < target; page++) {
      const res = await withTimeout(
        fetcher.fetchBatch({ language: 'en', limit: 50, ...ps, offset }),
        timeoutMs,
        source,
      )
      seen += res.fetched.length
      for (const r of res.fetched) {
        const prev = rows.get(r.source_id)
        // 여러 목록(장르·단편 등)에 걸린 같은 책은 주제를 합친다 — 목록 소속이 곧 신호다
        if (prev) prev.subjects = [...new Set([...prev.subjects, ...r.subjects])]
        else rows.set(r.source_id, { ...r, subjects: [...r.subjects] })
      }
      if (res.next_offset == null || res.fetched.length === 0) break
      offset = res.next_offset
    }
  }
  return [...rows.values()].slice(0, target * paramSets.length)
}

export async function runPlan(req: SourcingRequest, deps: PlanDeps): Promise<PlanResult> {
  const timeoutMs = deps.timeoutMs ?? 25_000
  const cap = deps.perSourceCap ?? 120
  const target = Math.min(cap, req.count * 10 * 2)
  const sourceList: AnySeedSource[] =
    req.sources === 'auto' ? (Object.keys(deps.fetchers) as AnySeedSource[]) : req.sources

  // S1 — 소스별 팬아웃(병렬). 하나가 죽어도 나머지로 진행.
  const reports: SourceReport[] = []
  const collected: SeedRow[] = []
  await Promise.all(
    sourceList.map(async (source) => {
      const fetcher = deps.fetchers[source]
      const route = routeSource(source, req)
      const params = route.params
      if (!fetcher || !params) {
        reports.push({ source, status: 'skipped', fetched: 0, reason: !fetcher ? 'fetcher 없음' : route.reason })
        return
      }
      try {
        const rows = await collect(source, fetcher, params, target, timeoutMs)
        collected.push(...rows)
        reports.push({ source, status: 'ok', fetched: rows.length, reason: null })
      } catch (e) {
        reports.push({ source, status: 'error', fetched: 0, reason: e instanceof Error ? e.message : String(e) })
      }
    }),
  )
  reports.sort((a, b) => a.source.localeCompare(b.source))

  // 소스 안 백분위
  const popBy = new Map<SeedRow, number | null>()
  for (const source of new Set(collected.map((r) => r.source))) {
    const rows = collected.filter((r) => r.source === source)
    // popularity_rank 의미가 소스마다 다르다 — 순위형(1=최고)은 뒤집어서 백분위
    const lowerIsBetter = POPULARITY_IS_RANK.has(source)
    const pct = percentiles(rows.map((r) => (r.popularity_rank == null ? null : lowerIsBetter ? -r.popularity_rank : r.popularity_rank)))
    rows.forEach((r, i) => popBy.set(r, pct[i] ?? null))
  }

  // S2 — 권리·대상·제외
  const rejectedReasons: Record<string, number> = {}
  const rejectedTop: PlanResult['rejected']['top'] = []
  const excludedAuthors = req.exclude.authors.map((a) => a.toLowerCase())
  const excludedTitles = new Set(req.exclude.titles.map(normalizeWorkTitle))
  let rejectedRows = 0
  const reject = (r: SeedRow, reasons: string[]) => {
    rejectedRows += 1
    for (const x of reasons) {
      // 사유별 집계 — 이름·연도를 떼어 같은 사유끼리 묶는다
      const k = x.replace(/\(.*?\)/g, '').replace(/\d{4}/g, 'YYYY').split(' — ')[0]!.trim()
      rejectedReasons[k] = (rejectedReasons[k] ?? 0) + 1
    }
    if (rejectedTop.length < 15) rejectedTop.push({ title: r.title, author: r.author, reasons })
  }

  // 같은 작품의 다른 판본이 준 저자 사망연도를 빌려 쓴다 — SE 는 사망연도를 안 주고 PG 는 준다.
  // 빌리지 않으면 SE 판본만 보류(hold)가 돼 판본 우선순위(SE > PG)가 뒤집힌다.
  const deathByKey = new Map<string, number>()
  for (const r of collected) if (r.author_death_year != null) deathByKey.set(workKey(r.title, r.author), r.author_death_year)

  type Judged = { row: SeedRow; rights: RightsVerdict; license: string }
  const judged: Judged[] = []
  for (const row of collected) {
    const text = [row.genre ?? '', ...row.subjects, row.title].join(' | ')
    if ((req.audience === 'teen' || req.audience === 'child') && ADULT_ONLY.test(text)) {
      reject(row, ['성인 전용 주제 표지'])
      continue
    }
    if (row.author && excludedAuthors.some((a) => row.author!.toLowerCase().includes(a))) {
      reject(row, ['요청에서 제외한 저자'])
      continue
    }
    if (excludedTitles.has(normalizeWorkTitle(row.title))) {
      reject(row, ['요청에서 제외한 제목'])
      continue
    }
    // 책마다 라이선스가 다른 소스(GDL·Bloom)는 행의 표기가 우선
    const license = row.license !== undefined ? row.license : SOURCE_LICENSE[row.source]
    const translators = row.translators ?? seTranslators(row)
    const rights = rightsVerdict(
      {
        license,
        author: row.author
          ? { name: row.author, deathYear: row.author_death_year ?? deathByKey.get(workKey(row.title, row.author)) ?? null }
          : null,
        // Gutendex 는 번역자 목록을 준다 — 비었으면 원작으로 본다(다른 소스는 미상 → null)
        // 번역 신호 — packages/library-pipeline 의 classifyTranslationRights(번역자 메타·SE 기여자·비영어 원작 저자)
        translated:
          classifyTranslationRights(
            { source: row.source, source_id: row.source_id, author: row.author, translators: translators.map((t) => t.name) },
            deps.now.getUTCFullYear(),
          ).status !== 'original',
        translators: translators.map((t) => ({ name: t.name, deathYear: t.death_year })),
        publishedYear: row.published_year,
      },
      req.rights,
      deps.now,
    )
    if (rights.verdict === 'reject') {
      reject(row, rights.reasons.length ? rights.reasons : ['권리 판정 reject'])
      continue
    }
    judged.push({ row, rights, license: license ?? '' })
  }

  // S3 — 작품 키로 묶기
  const groups = new Map<string, Judged[]>()
  for (const j of judged) {
    const k = workKey(j.row.title, j.row.author)
    groups.set(k, [...(groups.get(k) ?? []), j])
  }

  const edition = (j: Judged): Edition => ({
    source: j.row.source,
    source_id: j.row.source_id,
    title: j.row.title,
    author: j.row.author,
    source_url: j.row.source_url,
    cover_url: j.row.cover_url,
    popularity_raw: j.row.popularity_rank,
    pop: popBy.get(j.row) ?? null,
  })

  const alreadyOwned: PlanResult['already_owned'] = []
  const works: WorkCandidate[] = []
  for (const [key, list] of groups) {
    const owned = req.exclude.alreadyInLibrary ? deps.owned.get(key) : undefined
    if (owned) {
      alreadyOwned.push({ key, title: list[0]!.row.title, author: list[0]!.row.author, owned_as: owned })
      continue
    }
    const texts = list
      .filter((j) => TEXT_EDITION_SOURCES.has(j.row.source))
      .sort((a, b) => {
        // pass 우선 → 판본 우선순위
        const v = (a.rights.verdict === 'pass' ? 0 : 1) - (b.rights.verdict === 'pass' ? 0 : 1)
        return v !== 0 ? v : (EDITION_PRIORITY[a.row.source] ?? 9) - (EDITION_PRIORITY[b.row.source] ?? 9)
      })
    const main = texts[0] ?? list.find((j) => j.row.source !== 'librivox')
    if (!main) continue // 오디오만 있는 작품은 본문 판본이 없어 제외
    const audio = list.find((j) => j.row.source === 'librivox') ?? null
    const pops = list.map((j) => popBy.get(j.row) ?? null).filter((p): p is number => p != null)
    const pop = pops.length ? Math.max(...pops) : null // 판본 간 합치지 않고 최댓값
    const subjects = [...new Set(list.flatMap((j) => j.row.subjects))]
    const { fit, notes } = fitScore(
      { title: main.row.title, subjects, genre: main.row.genre, wordCount: main.row.word_count, estVLevel: main.row.est_v_level ?? null },
      req,
    )
    const deathYear = list.map((j) => j.row.author_death_year).find((y) => y != null) ?? null
    works.push({
      key,
      title: main.row.title,
      author: main.row.author,
      author_birth_year: list.map((j) => j.row.author_birth_year).find((y) => y != null) ?? null,
      author_death_year: deathYear,
      translators: main.row.translators ?? [],
      subjects: subjects.slice(0, 12),
      genre: main.row.genre,
      text_edition: edition(main),
      other_editions: list.filter((j) => j !== main && j !== audio).map(edition),
      audio_pair: audio ? edition(audio) : null,
      pop,
      fit,
      score: combinedScore(pop, fit, req.rank),
      fit_notes: notes,
      rights: main.rights,
      license: main.license,
      seed_row: main.row,
    })
  }

  // S4 — 점수 → 동점은 SE 우선 → 오디오 짝
  works.sort(
    (a, b) =>
      b.score - a.score ||
      (EDITION_PRIORITY[a.text_edition.source] ?? 9) - (EDITION_PRIORITY[b.text_edition.source] ?? 9) ||
      Number(b.audio_pair != null) - Number(a.audio_pair != null) ||
      a.key.localeCompare(b.key),
  )

  const ranked = works.filter((w) => w.rights.verdict === 'pass')
  const held = works.filter((w) => w.rights.verdict === 'hold')

  // 메타데이터 — Open Library(인기 신호·저자 사망연도). 점수에 넣지 않는다. 실패해도 plan 은 진행.
  let signals: PlanResult['signals']
  if (deps.openLibrary) {
    const lookup = deps.openLibrary
    const n = req.count * 3
    // 저자 없는 작품(그림책 목록 등)은 제목만으로 엉뚱한 책이 걸리므로 조회하지 않는다.
    // 동시 4건씩 — 한꺼번에 30건을 쏘면 Open Library 가 느려져 대부분 타임아웃났다(2026-12-04 그림책 주문 20/30 실패).
    const targets = [...ranked.slice(0, n), ...held.slice(0, n)].filter((w) => w.author)
    let found = 0
    let failed = 0
    for (let i = 0; i < targets.length; i += 4) {
      await Promise.all(
        targets.slice(i, i + 4).map(async (w) => {
          try {
            const r = await withTimeout(lookup(w.title, w.author), timeoutMs, `open_library ${w.title}`)
            w.open_library = r
            if (r) found += 1
          } catch (e) {
            failed += 1
            w.open_library = { error: e instanceof Error ? e.message : String(e) }
          }
        }),
      )
    }
    signals = [{ name: 'open_library', looked_up: targets.length, found, failed }]
  }

  const total = rejectedRows
  return {
    generated_at: deps.now.toISOString(),
    request: req,
    sources: reports,
    ranked,
    held,
    ...(signals ? { signals } : {}),
    already_owned: alreadyOwned,
    rejected: { total, by_reason: rejectedReasons, top: rejectedTop },
  }
}
