// scripts/lcp/sourcing/catalog/sw-teacher.mjs
//
// StoryWeaver 교사용 자료 큐레이션 — 「교육자용 주제 목록(Lists)」의 목록 설명·책별 수업 활용 안내를 모아
// 책마다 붙인다. 본문·삽화·낭독은 받지 않는다(낭독·영상은 CC BY-NC-ND).
//   pnpm dlx tsx scripts/lcp/sourcing/catalog.mjs sw-teacher [--ids <file>] [--commit]
// 목록 ID: 기본 scripts/lcp/sourcing/catalog/data/sw-teacher-list-ids.txt(한 줄에 하나). 목록 색인 API 는
//   로그인 토큰이 필요해 스크립트가 부르지 않는다 — 로그인한 브라우저의 목록 화면에서 ID 를 모아 이 파일에 더한다.
//   목록 상세 API(/api/v1/lists/<id>)는 공개다.
// 판단부: apps/web/src/lib/library/storyweaver-teacher.ts.
// 쓰기: library_seed_catalog.curation_meta.storyweaver_teacher(키 하나만 — 다른 키 보존) ·
//   은행 책(library_books source='storyweaver')의 curation_metadata.teacher_guide(같은 값).
// 속도 제한 1.1초 · 응답 캐시 .local/storyweaver-cache 6일. 재실행 안전: 내용이 같으면 쓰지 않는다. 행을 지우지 않는다.

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const teacher = await import('../../../../apps/web/src/lib/library/storyweaver-teacher.ts')

const API = 'https://storyweaver.org.in/api/v1'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
const CACHE_DIR = path.resolve('.local/storyweaver-cache')
const CACHE_MS = 6 * 24 * 3600 * 1000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function arg(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

let network = 0
async function getJson(url, now) {
  const file = path.join(CACHE_DIR, `${crypto.createHash('sha1').update(url).digest('hex')}.json`)
  if (fs.existsSync(file) && now - fs.statSync(file).mtimeMs < CACHE_MS) return JSON.parse(fs.readFileSync(file, 'utf8'))
  for (let attempt = 0; ; attempt++) {
    try {
      await sleep(1100)
      network++
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const json = await res.json()
      fs.mkdirSync(CACHE_DIR, { recursive: true })
      fs.writeFileSync(file, JSON.stringify(json))
      return json
    } catch (e) {
      if (attempt >= 2) throw new Error(`${url} — ${e instanceof Error ? e.message : String(e)}`)
      await sleep(2000 * (attempt + 1))
    }
  }
}

export async function run(argv, ctx) {
  const now = ctx.now.getTime()
  const idsFile = path.resolve(arg(argv, '--ids') ?? 'scripts/lcp/sourcing/catalog/data/sw-teacher-list-ids.txt')
  const ids = [...new Set(fs.readFileSync(idsFile, 'utf8').split(/\s+/).filter((s) => /^\d+$/.test(s)))]
  const guides = []
  const lists = []
  const failed = []
  for (const id of ids) {
    try {
      const parsed = teacher.parseTeacherList(await getJson(`${API}/lists/${id}`, now))
      if (!parsed) throw new Error('형식 불일치')
      lists.push({ ...parsed.list, english_books: parsed.books.length })
      guides.push(...parsed.books)
    } catch (e) {
      failed.push({ id, error: e instanceof Error ? e.message : String(e) })
    }
  }
  const merged = teacher.mergeTeacherGuides(guides)
  const slugs = [...merged.keys()]
  const stats = { lists: lists.length, failed: failed.length, books: slugs.length, with_usage: 0, catalog_hit: 0, catalog_written: 0, bank_hit: 0, bank_written: 0, network }
  for (const g of merged.values()) if (g.usage_en.length) stats.with_usage++

  for (let i = 0; i < slugs.length; i += 200) {
    const chunk = slugs.slice(i, i + 200)
    // 쓰기 직전에 다시 읽는다 — 다른 단계가 쓴 키를 보존한다.
    const { data: rows, error } = await ctx.client.from('library_seed_catalog').select('id,source_id,curation_meta').eq('source', 'storyweaver').in('source_id', chunk)
    if (error) throw new Error(`library_seed_catalog 조회 실패: ${error.message}`)
    for (const row of rows) {
      stats.catalog_hit++
      const meta = teacher.teacherMeta(merged.get(row.source_id), ctx.now)
      if (!teacher.teacherMetaChanged(row.curation_meta?.storyweaver_teacher, meta)) continue
      stats.catalog_written++
      if (ctx.commit) {
        const { error: e } = await ctx.client.from('library_seed_catalog').update({ curation_meta: { ...(row.curation_meta ?? {}), storyweaver_teacher: meta } }).eq('id', row.id)
        if (e) throw new Error(`카탈로그 갱신 실패 ${row.source_id}: ${e.message}`)
      }
    }
    const { data: books, error: be } = await ctx.client.from('library_books').select('id,source_id,curation_metadata').eq('source', 'storyweaver').in('source_id', chunk)
    if (be) throw new Error(`library_books 조회 실패: ${be.message}`)
    for (const book of books) {
      stats.bank_hit++
      const meta = teacher.teacherMeta(merged.get(book.source_id), ctx.now)
      if (!teacher.teacherMetaChanged(book.curation_metadata?.teacher_guide, meta)) continue
      stats.bank_written++
      if (ctx.commit) {
        const { error: e } = await ctx.client.from('library_books').update({ curation_metadata: { ...(book.curation_metadata ?? {}), teacher_guide: meta } }).eq('id', book.id)
        if (e) throw new Error(`도서 갱신 실패 ${book.source_id}: ${e.message}`)
      }
    }
  }
  stats.network = network
  const kinds = {}
  for (const g of merged.values()) for (const k of g.kinds) kinds[k] = (kinds[k] ?? 0) + 1
  const today = ctx.now.toISOString().slice(0, 10).replace(/-/g, '')
  const report = path.join(ctx.runsDir, `${today}-sw-teacher.json`)
  fs.writeFileSync(report, JSON.stringify({ mode: ctx.commit ? 'commit' : 'dry-run', stats, kinds, lists, failed }, null, 2) + '\n')
  console.log(`  storyweaver sw-teacher ${ctx.commit ? 'COMMIT' : 'dry-run'}: ${JSON.stringify(stats)} → ${path.relative(process.cwd(), report)}`)
}
