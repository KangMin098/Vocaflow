// scripts/play/open-books/export-r17.mts
// 열리는 책 17차 ① — 낭독 80권(16차 계획)의 남은 관문(쓰임·내용 질문·글그림 대조·미리 만나기·이름) 판정 자료 내보내기(읽기만 · DB 쓰기 0).
//   책마다: 쪽(삽화 차례 · 글 · 그림 주소 · 내려 받은 png) · 쪽 해시 bookPagesSha · 지금 꾸러미(개정·premeet 낱말·이름·뺀 쪽) ·
//   16차 행(구간·섬·코스·눌러 들을 낱말) · 이름 후보(판 14 §33 목록 names-v14.json 에 든 쪽 글 꼴) · 지금 쓰임(play_usage 있음 여부).
//   판정 청크 = <out>/chunk-NN.json(10권씩 · 16차 고른 차례 · 구간 다 먼저).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/export-r17.mts --out <폴더> [--now <ISO>]
// 재실행 안전(있는 그림은 다시 받지 않는다).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { readPlayUsage, usageHasDevUse } from '../../../apps/web/src/lib/play-content/storyweaver-usage'

const require_ = createRequire(path.resolve('package.json'))
const sharp = require_('sharp')
const { createClient } = require_('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const OUT = val('out')
if (!OUT) throw new Error('--out <폴더>')
const NOW = val('now') ?? new Date().toISOString()
const HERE = path.dirname(fileURLToPath(import.meta.url))
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const plan16 = JSON.parse(fs.readFileSync(path.join(HERE, 'reviews/r16/narration-80.json'), 'utf8')) as { rows: { order: number; band: string; adds: string[]; bookId: string; title: string; island: number; course: number; course_label: string; via: string; press_list: string[] }[] }
const rows = [...plan16.rows].sort((a, b) => (a.band === b.band ? a.order - b.order : a.band === 'da' ? -1 : 1))
const names = new Set((JSON.parse(fs.readFileSync(path.join(HERE, 'data/names-v14.json'), 'utf8')).names as [string, number, number, string][]).map((n) => n[0]))
const ids = rows.map((r) => r.bookId)

const { data: books, error } = await db.from('library_books').select('id,title,source,source_id,age_band,license,illustrations').in('id', ids)
if (error) throw new Error(error.message)
const { data: bundles, error: e2 } = await db.from('play_book_bundles').select('book_id,revision,status,elements').is('edition_id', null).in('book_id', ids).order('revision', { ascending: false })
if (e2) throw new Error(e2.message)
const { data: cats, error: e3 } = await db.from('library_seed_catalog').select('imported_book_id,curation_meta').in('imported_book_id', ids)
if (e3) throw new Error(e3.message)
const bookOf = new Map((books ?? []).map((b: { id: string }) => [b.id, b]))
const bundleOf = new Map<string, { revision: number; status: string; elements: Record<string, unknown> }>()
for (const b of bundles ?? []) if (!bundleOf.has(b.book_id)) bundleOf.set(b.book_id, b)
const catOf = new Map((cats ?? []).map((c: { imported_book_id: string; curation_meta: unknown }) => [c.imported_book_id, c.curation_meta]))

const nameKey = (w: string) => w.toLowerCase().replace(/[’']s$/, '')
const items = []
fs.mkdirSync(path.join(OUT, 'img'), { recursive: true })
for (const r of rows) {
  const b = bookOf.get(r.bookId) as { id: string; title: string; source: string; source_id: string; age_band: string | null; license: string | null; illustrations: unknown } | undefined
  const bu = bundleOf.get(r.bookId)
  if (!b || !bu) throw new Error(`책 또는 꾸러미 없음 ${r.bookId}`)
  const ills = sortedIlls(b.illustrations)
  const dir = path.join(OUT, 'img', b.id.slice(0, 8))
  fs.mkdirSync(dir, { recursive: true })
  const pages = []
  for (const [i, ill] of ills.entries()) {
    const file = path.join(dir, `${i}.png`)
    if (ill.url && !fs.existsSync(file)) {
      const res = await fetch(ill.url)
      if (!res.ok) throw new Error(`그림 받기 실패 ${b.title} ${i}: ${res.status}`)
      await sharp(Buffer.from(await res.arrayBuffer())).resize({ width: 640, withoutEnlargement: true }).png().toFile(file)
    }
    pages.push({ illustration: i, text: (ill.alt ?? '').trim(), image: ill.url ? path.resolve(file) : null })
  }
  const e = bu.elements
  const pm = (e.premeet ?? {}) as { words?: { word: string; page?: number }[]; names?: string[] }
  const basis = (e.word_count_basis ?? {}) as { excluded?: number[] }
  const tokens = pages.flatMap((p) => p.text.match(/[A-Za-z][A-Za-z’'-]*/g) ?? [])
  const nameCands = [...new Set(tokens.filter((t) => names.has(nameKey(t))).map((t) => t.replace(/[’']s$/, '')))]
  const usage = readPlayUsage(catOf.get(b.id))
  items.push({
    bookId: b.id, title: b.title, source: b.source, license: b.license, kids: b.age_band === 'kids', band: r.band, adds: r.adds, island: r.island, course: r.course_label, via: r.via,
    pagesSha: bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' }))),
    bundle: { revision: bu.revision, status: bu.status, release: e.release ?? null, level: e.level ?? null, excluded: basis.excluded ?? [], premeetWords: (pm.words ?? []).map((w) => ({ word: w.word, page: w.page ?? null })), names: pm.names ?? [] },
    nameCandidates: nameCands, pressWords: r.press_list, usage: { present: !!usage, devOk: usageHasDevUse(usage), drafted_at: usage?.drafted_at ?? null },
    pages,
  })
}
for (let i = 0; i < items.length; i += 10) {
  fs.writeFileSync(path.join(OUT, `chunk-${String(i / 10 + 1).padStart(2, '0')}.json`), JSON.stringify({ made_at: NOW, items: items.slice(i, i + 10) }, null, 1) + '\n')
}
fs.writeFileSync(path.join(OUT, 'books.json'), JSON.stringify({ made_at: NOW, items: items.map(({ pages, ...x }) => ({ ...x, pages: pages.length })) }, null, 1) + '\n')
console.log(JSON.stringify({ books: items.length, pages: items.reduce((a, x) => a + x.pages.length, 0), chunks: Math.ceil(items.length / 10), premeetBooks: items.filter((x) => x.bundle.premeetWords.length).length, premeetWords: items.reduce((a, x) => a + x.bundle.premeetWords.length, 0), withNames: items.filter((x) => x.bundle.names.length).length, usagePresent: items.filter((x) => x.usage.present).length, usageDevOk: items.filter((x) => x.usage.devOk).length, released: items.filter((x) => x.bundle.release).length, statuses: [...new Set(items.map((x) => x.bundle.status))] }))
