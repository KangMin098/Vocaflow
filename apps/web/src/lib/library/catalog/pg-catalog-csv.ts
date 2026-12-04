// apps/web/src/lib/library/catalog/pg-catalog-csv.ts
//
// Project Gutenberg 공식 주간 목록 파일(pg_catalog.csv — 본문 아님) → SeedRow.
// Gutendex·gutenberg.org 검색이 죽었을 때 catalog harvest --source gutenberg --from-csv <파일> 로 쓴다.
// 열: Text#, Type, Issued, Title, Language, Authors, Subjects, LoCC, Bookshelves.
// 다운로드 수가 없어 인기 신호는 비운다(지어내지 않는다 — enrich 가 Open Library 등으로 채운다).

import type { SeedRow } from '../seed-fetchers/types'

/** 따옴표·쉼표·줄바꿈을 품은 CSV 한 덩어리 → 행 배열 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

const split = (s: string | undefined) =>
  (s ?? '')
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean)

/** 'Twain, Mark, 1835-1910 [Author]' → 이름 'Twain, Mark' · 생몰 1835/1910 (BC·추정 표기는 버린다) */
export function parsePgAuthor(raw: string): { name: string | null; birth: number | null; death: number | null } {
  const first = split(raw)[0]
  if (!first) return { name: null, birth: null, death: null }
  const noRole = first.replace(/\[[^\]]*\]/g, '').trim()
  const m = noRole.match(/,\s*(\d{3,4})\??-(\d{3,4})\??\s*$/)
  // 끝의 생몰 조각(숫자가 든 마지막 쉼표 조각 — '1835-1910' · '-1785' · '1600? BCE')을 떼어 이름만
  const name = noRole.replace(/,\s*[^,]*\d[^,]*$/, '').trim() || null
  return { name, birth: m ? Number(m[1]) : null, death: m ? Number(m[2]) : null }
}

export interface PgCsvPick {
  row: SeedRow
  scopes: string[]
}

/**
 * 영어·Text 만, 주제/서가가 topics 중 하나에 걸리는 책을 topic 별 균등 상한(total/topics)으로 고른다.
 * 정렬은 책 번호 오름차순(인기순이 아니다 — 파일에 다운로드 수가 없다).
 */
export function pickPgCatalogRows(rows: string[][], topics: string[], total: number): PgCsvPick[] {
  const [head, ...body] = rows
  if (!head) return []
  const col = (n: string) => head.findIndex((h) => h.trim().toLowerCase() === n.toLowerCase())
  const iId = col('Text#'), iType = col('Type'), iTitle = col('Title'), iLang = col('Language'), iAuth = col('Authors')
  const iSubj = col('Subjects'), iShelf = col('Bookshelves')
  const perTopic = Math.ceil(total / topics.length)
  const taken = new Map<string, number>()
  const out = new Map<string, PgCsvPick>()
  const sorted = body.filter((r) => r[iId]).sort((a, b) => Number(a[iId]) - Number(b[iId]))
  for (const r of sorted) {
    if ((r[iType] ?? '').trim() !== 'Text') continue
    if (!split(r[iLang]).some((l) => l === 'en')) continue
    const subjects = split(r[iSubj])
    const shelves = split(r[iShelf])
    const hay = [...subjects, ...shelves].join(' | ').toLowerCase()
    const hit = topics.filter((t) => hay.includes(t.toLowerCase()) && (taken.get(t) ?? 0) < perTopic)
    if (!hit.length) continue
    const id = r[iId]!.trim()
    const a = parsePgAuthor(r[iAuth] ?? '')
    for (const t of hit) taken.set(t, (taken.get(t) ?? 0) + 1)
    out.set(id, {
      row: {
        source: 'gutenberg',
        source_id: id,
        title: (r[iTitle] ?? '').replace(/\s+/g, ' ').trim(),
        author: a.name,
        author_birth_year: a.birth,
        author_death_year: a.death,
        language: 'en',
        genre: null,
        subjects,
        bookshelves: shelves,
        media_type: 'Text',
        popularity_rank: null,
        cover_url: null,
        source_url: `https://www.gutenberg.org/ebooks/${id}`,
        published_year: null,
        word_count: null,
      } as SeedRow,
      scopes: hit.map((t) => `gutenberg:${t}`),
    })
    if (out.size >= total) break
  }
  return [...out.values()]
}
