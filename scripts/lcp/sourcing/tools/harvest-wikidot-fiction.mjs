// scripts/lcp/sourcing/tools/harvest-wikidot-fiction.mjs
// Backrooms Wiki · Wanderers' Library 카탈로그 수확(목록·메타데이터만) → runs/catalog/<source>.jsonl. DB 쓰기 없음.
//   Crom GraphQL(https://api.crom.avn.sh/graphql) 공개 색인에서 평점순으로 읽는다(scp-wiki.ts 와 같은 방식, 순수 node 복제).
//   라이선스 근거: 두 사이트의 페이지 바닥글 「Unless otherwise stated, the content of this page is licensed under
//   Creative Commons Attribution-ShareAlike 3.0 License」(2026-12-05 확인). 청소년 부적합 태그는 제외하고 사유별로 센다.
// 실행: node scripts/lcp/sourcing/tools/harvest-wikidot-fiction.mjs [--only backrooms_wiki|wanderers_library]
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const CROM = 'https://api.crom.avn.sh/graphql'
const UA = 'VocaflowCatalog/1.0 (research)'
const LICENSE = 'CC BY-SA 3.0'
const LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/3.0/'
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'runs', 'catalog')

const EXCLUDED = {
  _adult: 'adult_warning', adult: 'adult_warning', nsfw: 'adult_warning', mature: 'adult_warning', explicit: 'explicit',
  sexual: 'sexual', 'sexual-content': 'sexual', erotica: 'sexual', reproductive: 'sexual',
  gore: 'gore', 'body-horror': 'gore', torture: 'gore', cannibalism: 'gore', gorefest: 'gore',
  suicide: 'self_harm', 'self-harm': 'self_harm',
}
const SKIP_TAGS = ['hub', 'admin', 'guide', 'essay', 'contest', 'author', 'artist', 'audio', 'archived', 'joke-entry', 'joke']

const SOURCES = {
  backrooms_wiki: {
    base: 'http://backrooms-wiki.wikidot.com', host: 'https://backrooms-wiki.wikidot.com', site: 'Backrooms Wiki',
    targets: [{ tag: 'level', want: 200 }, { tag: 'entity', want: 80 }, { tag: 'tale', want: 80 }],
    contentType: (tags) => (tags.includes('tale') ? 'short_story' : 'article'),
    genre: (tags) => (tags.includes('tale') ? 'Tale' : tags.includes('entity') ? 'Entity document' : 'Level document'),
  },
  wanderers_library: {
    base: 'http://wanderers-library.wikidot.com', host: 'https://wanderers-library.wikidot.com', site: "Wanderers' Library",
    targets: [{ tag: 'entry', want: 360 }],
    contentType: (tags) => (tags.includes('document') && !tags.includes('prose') ? 'article' : 'short_story'),
    genre: (tags) => (tags.includes('document') && !tags.includes('prose') ? 'In-universe document' : 'Story'),
  },
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const query = (base, tag, after) => `{ pages(sort: {key: RATING, order: DESC}, filter: {anyBaseUrl: [${JSON.stringify(base)}], wikidotInfo: {tags: {eq: ${JSON.stringify(tag)}}}}, first: 100${after ? `, after: ${JSON.stringify(after)}` : ''}) { edges { node { url wikidotInfo { title rating voteCount tags createdAt wikidotId createdBy { name } } attributions { type user { name } } alternateTitles { title } } } pageInfo { hasNextPage endCursor } } }`

async function post(body) {
  const r = await fetch(CROM, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': UA }, body: JSON.stringify(body) })
  if (!r.ok) throw new Error(`crom HTTP ${r.status}`)
  const j = await r.json()
  if (j.errors?.length) throw new Error(`crom: ${j.errors.map((e) => e.message).join('; ')}`)
  return j.data.pages
}

function authors(n) {
  const by = (t) => [...new Set(n.attributions.filter((a) => t.includes(a.type) && a.user?.name).map((a) => a.user.name))]
  const p = by(['AUTHOR', 'REWRITE'])
  if (p.length) return p
  const s = by(['SUBMITTER'])
  if (s.length) return s
  return n.wikidotInfo?.createdBy?.name ? [n.wikidotInfo.createdBy.name] : []
}

async function harvest(key, harvestedAt) {
  const S = SOURCES[key]
  const evidence = `${S.host.replace('https://', '')} page footer: "Unless otherwise stated, the content of this page is licensed under Creative Commons Attribution-ShareAlike 3.0 License" (checked 2026-12-05 via page HTML)`
  const rows = []
  const seen = new Set()
  const excluded = {}
  let excludedItems = 0
  let skipped = 0
  let scanned = 0
  for (const { tag, want } of S.targets) {
    let after = null
    let got = 0
    for (let i = 0; i < 20 && got < want; i++) {
      const page = await post({ query: query(S.base, tag, after) })
      for (const { node: n } of page.edges) {
        if (got >= want) break
        scanned++
        const info = n.wikidotInfo
        const tags = info?.tags ?? []
        const ex = [...new Set(tags.filter((t) => t in EXCLUDED).map((t) => EXCLUDED[t]))]
        if (ex.length) { excludedItems++; for (const k of ex) excluded[k] = (excluded[k] ?? 0) + 1; continue }
        if (tags.some((t) => SKIP_TAGS.includes(t))) { skipped++; continue }
        const slug = n.url.replace(/^https?:\/\/[^/]+\//, '')
        if (seen.has(slug)) continue
        seen.add(slug)
        const url = `${S.host}/${slug}`
        const pageTitle = info?.title ?? slug
        const alt = n.alternateTitles?.[0]?.title?.trim() || null
        const title = alt && alt !== pageTitle ? `${pageTitle}: ${alt}` : pageTitle
        const au = authors(n)
        const author = au.length ? au.join(', ') : null
        const year = info?.createdAt ? Number(info.createdAt.slice(0, 4)) || null : null
        const signals = {}
        if (info?.rating != null) signals.rating = info.rating
        if (info?.voteCount != null) signals.vote_count = info.voteCount
        rows.push({
          source: key, source_id: slug, title, author, author_birth_year: null, author_death_year: null,
          language: 'en', genre: S.genre(tags), subjects: tags.filter((t) => !t.startsWith('_') && !t.startsWith('crom:')),
          popularity_rank: null, cover_url: null, source_url: url, published_year: year, word_count: null,
          description: null, est_v_level: null,
          curation_meta: {
            license: LICENSE, license_url: LICENSE_URL, license_evidence: evidence,
            license_box_on_page: tags.includes('_licensebox'),
            item_license_verified: false,
            rights_hold_reason: 'Wikidot 약관상 자동 페이지 열람 제한 — 항목별 권리 검증 허락·공식 경로 확보 전 보류',
            attribution_text: `"${title}" by ${author ?? `${S.site} contributors`}, ${S.site}, ${url}, licensed under ${LICENSE} (${LICENSE_URL})`,
            content_type: S.contentType(tags), share_alike: true, origin_country: null, first_published_year: year,
            wikidot_id: info?.wikidotId ?? null,
            attributions: n.attributions.map((a) => ({ type: a.type, name: a.user?.name ?? null })),
            images_excluded: true,
            harvest: { signals, scopes: [`${key}:top-rated:${tag}`], harvested_at: harvestedAt },
          },
        })
        got++
      }
      if (!page.pageInfo.hasNextPage) break
      after = page.pageInfo.endCursor
      await sleep(1200)
    }
    await sleep(1200)
  }
  rows.sort((a, b) => (b.curation_meta.harvest.signals.rating ?? 0) - (a.curation_meta.harvest.signals.rating ?? 0))
  rows.forEach((r, i) => (r.popularity_rank = i + 1))
  const out = join(outDir, `${key}.jsonl`)
  mkdirSync(outDir, { recursive: true })
  writeFileSync(out, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  const ct = {}
  for (const r of rows) ct[r.curation_meta.content_type] = (ct[r.curation_meta.content_type] ?? 0) + 1
  console.log(JSON.stringify({ key, out, rows: rows.length, scanned, excludedItems, excludedByReason: excluded, skippedNonFiction: skipped, contentTypes: ct }))
}

const i = process.argv.indexOf('--only')
const keys = i > 0 ? [process.argv[i + 1]] : Object.keys(SOURCES)
const harvestedAt = new Date().toISOString().slice(0, 10)
for (const k of keys) await harvest(k, harvestedAt)
