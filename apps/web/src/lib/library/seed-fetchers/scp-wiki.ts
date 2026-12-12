// apps/web/src/lib/library/seed-fetchers/scp-wiki.ts
//
// SCP Foundation 위키(scp-wiki.wikidot.com) 카탈로그 수확기 — 목록·메타데이터만(본문·이미지 안 받음).
//   평점·태그·저자는 SCP 위키 기술팀의 공개 색인 Crom GraphQL(https://api.crom.avn.sh/graphql)에서 읽는다.
//   wikidot 페이지를 한 장씩 긁지 않아도 되고(요청 수 ≈ 행 수/100), 저자 귀속(attributions)이 정본에 가깝다.
//   라이선스: 페이지마다 별도 표기가 없으면 사이트 바닥글 「Unless otherwise stated, the content of this page is
//   licensed under Creative Commons Attribution-ShareAlike 3.0 License」가 근거다 → license_evidence 에 그 사실을 남긴다.
//   청소년 부적합 태그(_adult · sexual · body-horror …)는 제외하고 사유별로 센다.
// jsonl 전용 — library_seed_catalog source CHECK 에 'scp_wiki' 가 없다.

export const CROM_GRAPHQL_URL = 'https://api.crom.avn.sh/graphql'
export const SCP_BASE_URL = 'http://scp-wiki.wikidot.com'
export const SCP_LICENSE = 'CC BY-SA 3.0'
export const SCP_LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/3.0/'
export const SCP_LICENSE_EVIDENCE =
  'scp-wiki.wikidot.com page footer: "Unless otherwise stated, the content of this page is licensed under Creative Commons Attribution-ShareAlike 3.0 License" (site licensing guide: https://scp-wiki.wikidot.com/licensing-guide)'

/** 청소년 부적합으로 제외하는 위키 태그 → 사유 키. _adult 는 위키의 성인 경고 배너 태그다. */
export const SCP_EXCLUDED_TAGS: Record<string, string> = {
  _adult: 'adult_warning',
  sexual: 'sexual',
  reproductive: 'sexual',
  'body-horror': 'gore',
  gore: 'gore',
  torture: 'gore',
  cannibalism: 'gore',
  suicide: 'self_harm',
  'self-harm': 'self_harm',
}

export interface CromNode {
  url: string
  wikidotInfo: {
    title: string
    rating: number | null
    voteCount: number | null
    tags: string[]
    createdAt: string | null
    wikidotId: number | null
    createdBy: { name: string } | null
  } | null
  attributions: Array<{ type: string; user: { name: string } | null }>
  alternateTitles: Array<{ title: string }>
}

export interface CromPage {
  nodes: CromNode[]
  hasNextPage: boolean
  endCursor: string | null
}

export interface CatalogRow {
  source: string
  source_id: string
  title: string
  author: string | null
  author_birth_year: number | null
  author_death_year: number | null
  language: string
  genre: string | null
  subjects: string[]
  popularity_rank: number | null
  cover_url: string | null
  source_url: string
  published_year: number | null
  word_count: number | null
  description: string | null
  est_v_level: null
  curation_meta: Record<string, unknown>
}

export function cromQuery(tag: string, first: number, after: string | null): string {
  const cursor = after ? `, after: ${JSON.stringify(after)}` : ''
  return `{ pages(sort: {key: RATING, order: DESC}, filter: {anyBaseUrl: [${JSON.stringify(SCP_BASE_URL)}], wikidotInfo: {tags: {eq: ${JSON.stringify(tag)}}}}, first: ${first}${cursor}) { edges { node { url wikidotInfo { title rating voteCount tags createdAt wikidotId createdBy { name } } attributions { type user { name } } alternateTitles { title } } } pageInfo { hasNextPage endCursor } } }`
}

export function parseCromPages(json: unknown): CromPage {
  const j = json as {
    errors?: Array<{ message: string }>
    data?: { pages?: { edges: Array<{ node: CromNode }>; pageInfo: { hasNextPage: boolean; endCursor: string | null } } }
  }
  if (j.errors?.length) throw new Error(`crom: ${j.errors.map((e) => e.message).join('; ')}`)
  const p = j.data?.pages
  if (!p) throw new Error('crom: no data.pages')
  return { nodes: p.edges.map((e) => e.node), hasNextPage: p.pageInfo.hasNextPage, endCursor: p.pageInfo.endCursor }
}

/** 저자: AUTHOR·REWRITE·TRANSLATOR 귀속이 있으면 그 이름들, 없으면 SUBMITTER, 그것도 없으면 페이지 생성자. */
export function scpAuthors(n: CromNode): string[] {
  const by = (types: string[]) =>
    n.attributions.filter((a) => types.includes(a.type) && a.user?.name).map((a) => a.user!.name)
  const primary = [...new Set(by(['AUTHOR', 'REWRITE']))]
  if (primary.length) return primary
  const submit = [...new Set(by(['SUBMITTER']))]
  if (submit.length) return submit
  return n.wikidotInfo?.createdBy?.name ? [n.wikidotInfo.createdBy.name] : []
}

export function scpExclusion(tags: string[]): string[] {
  return [...new Set(tags.filter((t) => t in SCP_EXCLUDED_TAGS).map((t) => SCP_EXCLUDED_TAGS[t]))]
}

export type ScpResult = { row: CatalogRow; excluded: null } | { row: null; excluded: string[] }

export function scpNodeToRow(n: CromNode, scope: string, harvestedAt: string): ScpResult {
  const info = n.wikidotInfo
  const tags = info?.tags ?? []
  const excluded = scpExclusion(tags)
  if (excluded.length) return { row: null, excluded }
  const slug = n.url.replace(/^https?:\/\/[^/]+\//, '')
  const url = `https://scp-wiki.wikidot.com/${slug}`
  const pageTitle = info?.title ?? slug
  const alt = n.alternateTitles[0]?.title?.trim() || null
  const title = alt && alt !== pageTitle ? `${pageTitle}: ${alt}` : pageTitle
  const authors = scpAuthors(n)
  const author = authors.length ? authors.join(', ') : null
  const year = info?.createdAt ? Number(info.createdAt.slice(0, 4)) || null : null
  const contentTags = tags.filter((t) => !t.startsWith('_') && !t.startsWith('crom:'))
  const series = tags.find((t) => t.startsWith('crom:series-'))?.slice(5) ?? null
  const signals: Record<string, number> = {}
  if (info?.rating != null) signals.rating = info.rating
  if (info?.voteCount != null) signals.vote_count = info.voteCount
  return {
    excluded: null,
    row: {
      source: 'scp_wiki',
      source_id: slug,
      title,
      author,
      author_birth_year: null,
      author_death_year: null,
      language: 'en',
      genre: tags.includes('tale') ? 'Tale' : 'SCP article',
      subjects: contentTags,
      popularity_rank: null, // 수확기가 평점 순으로 매긴다
      cover_url: null,
      source_url: url,
      published_year: year,
      word_count: null,
      description: null,
      est_v_level: null,
      curation_meta: {
        license: SCP_LICENSE,
        license_url: SCP_LICENSE_URL,
        license_evidence: SCP_LICENSE_EVIDENCE,
        license_box_on_page: tags.includes('_licensebox'),
        attribution_text: `"${title}" by ${author ?? 'SCP Wiki contributors'}, SCP Foundation Wiki, ${url}, licensed under ${SCP_LICENSE} (${SCP_LICENSE_URL})`,
        content_type: 'article',
        share_alike: true,
        origin_country: null,
        author_nationality: null,
        first_published_year: year,
        scp_series: series,
        scp_wikidot_id: info?.wikidotId ?? null,
        scp_attributions: n.attributions.map((a) => ({ type: a.type, name: a.user?.name ?? null })),
        images_excluded: true,
        harvest: { signals, scopes: [scope], harvested_at: harvestedAt },
      },
    },
  }
}

export type PostJson = (url: string, body: unknown) => Promise<unknown>

export interface ScpHarvestOptions {
  post: PostJson
  sleep: (ms: number) => Promise<void>
  now: Date
  /** 태그별 목표 행 수(제외 후). */
  targets: Array<{ tag: string; want: number }>
  maxPagesPerTag?: number
}

export async function harvestScp(o: ScpHarvestOptions): Promise<{ rows: CatalogRow[]; excludedByReason: Record<string, number>; scanned: number }> {
  const harvestedAt = o.now.toISOString().slice(0, 10)
  const rows: CatalogRow[] = []
  const seen = new Set<string>()
  const excludedByReason: Record<string, number> = {}
  let scanned = 0
  for (const { tag, want } of o.targets) {
    let after: string | null = null
    let got = 0
    for (let i = 0; i < (o.maxPagesPerTag ?? 20) && got < want; i++) {
      const page = parseCromPages(await o.post(CROM_GRAPHQL_URL, { query: cromQuery(tag, 100, after) }))
      for (const n of page.nodes) {
        if (got >= want) break
        scanned++
        const r = scpNodeToRow(n, `scp_wiki:top-rated:${tag}`, harvestedAt)
        if (!r.row) {
          for (const k of r.excluded) excludedByReason[k] = (excludedByReason[k] ?? 0) + 1
          continue
        }
        if (seen.has(r.row.source_id)) continue
        seen.add(r.row.source_id)
        rows.push(r.row)
        got++
      }
      if (!page.hasNextPage) break
      after = page.endCursor
      await o.sleep(1200)
    }
  }
  rows.sort((a, b) => ((b.curation_meta.harvest as { signals: { rating?: number } }).signals.rating ?? 0) - ((a.curation_meta.harvest as { signals: { rating?: number } }).signals.rating ?? 0))
  rows.forEach((r, i) => (r.popularity_rank = i + 1))
  return { rows, excludedByReason, scanned }
}
