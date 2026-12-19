// scripts/kids/voice/slate-directions.mjs
// node scripts/kids/voice/slate-directions.mjs [--stem-ten] [--out <local-file>]
// 활성 원서 전용 연출표. DB 읽기만, 승인·합성·대기열 쓰기 없음.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { draftDirection } from '../../../apps/web/src/lib/play-content/narration.ts'
import { playLicenseOk } from '../../../apps/web/src/lib/play-factory/play-license.ts'
import { loadConfig, ROOT } from './queue/config.mjs'
import { buildScope, scopeSha } from './queue/cli.mjs'
import { totals } from './queue/assemble.mjs'

const held = new Set(['e09451b5-9d35-4b54-9481-694b2cac9951']) // Leo 3쪽 은하 전체라는 서술은 판 교정 필요
export function prepareDirections(books, existing, wanted) {
  const directions = [], holds = []
  for (const book of books) {
    if (!book.slate || 'excluded' in book.slate || existing.has(book.id) || (wanted && !wanted.has(book.id))) continue
    const row = book.bundles.filter(r => !r.edition_id).sort((a, b) => b.revision - a.revision)[0]
    const pages = [...(book.illustrations ?? [])].sort((a,b) => a.idx - b.idx).map(i => i.alt?.trim()).filter(Boolean)
    const reason = held.has(book.id) ? 'science_review'
      : !row || row.status !== 'draft' || row.elements.story?.source !== 'original' ? 'revision'
      : book.age_band !== 'kids' || !playLicenseOk(book.license) ? 'rights_review'
      : row.elements.wordless || !pages.length ? 'wordless'
      : row.elements.narration_v2 || row.elements.narration?.length ? 'existing_audio' : null
    if (reason) { holds.push({ id: book.id, reason }); continue }
    const island = row.elements.level
    directions.push({ ...draftDirection({ id: book.id, title: book.title, pages, island }), island, bundle_revision: row.revision })
  }
  return { directions, holds }
}

async function main() {
  const args = process.argv.slice(2)
  const read = file => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'))
  const wanted = args.includes('--stem-ten') ? new Set(read('scripts/kids/voice/book-question-stem.json').clips.map(c => c.bookId)) : null
  const existing = new Set(read('apps/web/src/lib/play-content/narration-directions.json').directions.map(d => d.book_id))
  process.loadEnvFile(path.join(ROOT, 'apps/web/.env.local'))
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const books = []
  for (let from = 0; ; from += 100) {
    const { data, error } = await db.from('library_books')
      .select('id,title,illustrations,license,age_band,slate:curation_metadata->play_slate_p500,bundles:play_book_bundles(edition_id,revision,status,elements)')
      .not('curation_metadata->play_slate_p500','is',null).order('id').range(from,from+99)
    if (error || !data) throw Error('선정표 조회 실패')
    books.push(...data)
    if (data.length < 100) break
  }
  const { directions, holds } = prepareDirections(books, existing, wanted)
  const { cfg, cast } = loadConfig()
  const build = dirs => buildScope({ directions: dirs, cfg, cast, ledger: { clips: {} }, include: { narration: true } })
  const rejected = build(directions).rejected
  const ready = directions.filter(d => {
    const issues = rejected.filter(x => x.id.startsWith('narr/' + d.book_id + '/'))
    if (issues.length) holds.push({ id: d.book_id, reason: 'text_check', issues })
    return !issues.length
  })
  const scope = build(ready)
  if (scope.rejected.length) throw Error('글 검사 실패')
  const sha = scopeSha(scope.requests.map(r => r.id))
  console.log({ books: ready.length, holds: holds.reduce((a,h) => { a[h.reason]=(a[h.reason]??0)+1; return a },{}), ...totals(scope.requests,cfg), sha })
  if (args.includes('--out')) fs.writeFileSync(args[args.indexOf('--out')+1], JSON.stringify({ directions: ready, holds, sha })+'\n', { flag:'wx' })
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(e => { console.error(e.message); process.exitCode = 1 })
