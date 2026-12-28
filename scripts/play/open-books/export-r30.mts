// scripts/play/open-books/export-r30.mts
// 열리는 책 30차 ① (12-27 20:35 조율) — 열린 바다 「혼자 읽기」 150권 고르기 + 판정 자료 내보내기(읽기만 · DB 쓰기 0).
//   후보 = 열린 바다 쓰임(초안 포함) · 글 있는 책 · 개발에서 아직 안 열림 · 낭독 말고 막는 것이 넷 모두(premeet·question·text_picture·usage).
//   단계 1~4 에 고르게(단계마다 --per 권 · 모자라면 다음 단계로 넘김) · 단계 안에서는 쪽 수 → 낱말 수 → 제목 차례(짧은 책 먼저).
//   책마다: 쪽(삽화 차례 · 글 · 내려 받은 png) · 쪽 해시 bookPagesSha · 지금 꾸러미(개정·premeet 낱말·이름·뺀 쪽) · 지금 쓰임 초안.
//   판정 청크 = <out>/chunk-NN.json(--chunk 권씩).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json
//   ../../scripts/play/open-books/export-r30.mts --out <폴더> [--target 150] [--chunk 10] [--now <ISO>] [--skip <앞 books.json,…>] [--first-chunk N] [--only <id 파일>]
//   --skip: 앞 묶음에서 이미 판정한 책은 고르지 않는다(둘째 묶음 · 통과가 모자랄 때). --first-chunk: 청크 번호 시작.
// 재실행 안전(있는 그림은 다시 받지 않는다 · 같은 DB 상태면 같은 고름).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { isWordless, unmet, usesOpenSea } from '../../../apps/web/src/lib/play-factory/band-stock'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { readPlayUsage } from '../../../apps/web/src/lib/play-content/storyweaver-usage'

const require_ = createRequire(path.resolve('package.json'))
const sharp = require_('sharp')
const { createClient } = require_('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
const OUT = val('out')
if (!OUT) throw new Error('--out <폴더>')
const TARGET = Number(val('target') ?? 150)
const CHUNK = Number(val('chunk') ?? 10)
const NOW = val('now') ?? new Date().toISOString()
const SKIP = new Set((val('skip') ?? '').split(',').filter(Boolean).flatMap((f) => (JSON.parse(fs.readFileSync(f, 'utf8')).items as { bookId: string }[]).map((x) => x.bookId)))
const FIRST = Number(val('first-chunk') ?? 1)
// 32차: --only <id 목록 파일(쉼표·줄바꿈)> — 그 책만 고른다(새로 꾸러미를 만든 열린 바다 새 책).
const ONLY = val('only') ? new Set(fs.readFileSync(val('only')!, 'utf8').split(/[\s,]+/).filter(Boolean)) : null
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const FOUR = ['premeet', 'question', 'text_picture', 'usage']
const stock = await loadStockBooks(db)
const pool = stock.filter((b) => usesOpenSea(b.usage) && !isWordless(b) && !SKIP.has(b.bookId) && (!ONLY || ONLY.has(b.bookId))).filter((b) => {
  const u = unmet(b, 'dev')
  if (!u.length) return false
  const other = u.filter((c) => c !== 'narration' && c !== 'gate')
  return other.length === FOUR.length && FOUR.every((c) => other.includes(c as never))
})

// 쪽 수를 알려고 책 행을 먼저 읽는다.
const ids = pool.map((b) => b.bookId)
const bookRows = new Map<string, { id: string; title: string; source: string; source_id: string; age_band: string | null; license: string | null; illustrations: unknown }>()
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db.from('library_books').select('id,title,source,source_id,age_band,license,illustrations').in('id', ids.slice(i, i + 100))
  if (error) throw new Error(error.message)
  for (const r of data ?? []) bookRows.set(r.id, r)
}
const pagesOf = (id: string) => sortedIlls(bookRows.get(id)?.illustrations).length
const byStage = new Map<number, typeof pool>()
for (const b of pool) { const s = b.seaStage ?? 0; byStage.set(s, [...(byStage.get(s) ?? []), b]) }
for (const list of byStage.values()) list.sort((a, b) => pagesOf(a.bookId) - pagesOf(b.bookId) || (a.wordCount ?? 1e9) - (b.wordCount ?? 1e9) || a.title.localeCompare(b.title, 'en') || a.bookId.localeCompare(b.bookId))
const stages = [1, 2, 3, 4]
const per = Math.ceil(TARGET / stages.length)
const chosen: typeof pool = []
let carry = 0
for (const s of stages) {
  const want = per + carry
  const take = (byStage.get(s) ?? []).slice(0, want)
  carry = want - take.length
  chosen.push(...take)
}
const picked = chosen.slice(0, TARGET)

const { data: bundles, error: e2 } = await db.from('play_book_bundles').select('book_id,revision,status,elements').is('edition_id', null).in('book_id', picked.map((b) => b.bookId)).order('revision', { ascending: false })
if (e2) throw new Error(e2.message)
const bundleOf = new Map<string, { revision: number; status: string; elements: Record<string, unknown> }>()
for (const b of bundles ?? []) if (!bundleOf.has(b.book_id)) bundleOf.set(b.book_id, b)
const { data: cats, error: e3 } = await db.from('library_seed_catalog').select('id,imported_book_id,curation_meta').in('imported_book_id', picked.map((b) => b.bookId))
if (e3) throw new Error(e3.message)
const catOf = new Map((cats ?? []).map((c: { id: string; imported_book_id: string; curation_meta: unknown }) => [c.imported_book_id, c]))

fs.mkdirSync(path.join(OUT, 'img'), { recursive: true })
const items = []
for (const s of picked) {
  const b = bookRows.get(s.bookId)
  const bu = bundleOf.get(s.bookId)
  if (!b || !bu) throw new Error(`책 또는 꾸러미 없음 ${s.bookId}`)
  const ills = sortedIlls(b.illustrations)
  const dir = path.join(OUT, 'img', b.id.slice(0, 8))
  fs.mkdirSync(dir, { recursive: true })
  const pages = []
  for (const [i, ill] of ills.entries()) {
    const file = path.join(dir, `${i}.png`)
    if (ill.url && !fs.existsSync(file)) {
      const res = await fetch(ill.url)
      if (!res.ok) throw new Error(`그림 받기 실패 ${b.title} ${i}: ${res.status}`)
      await sharp(Buffer.from(await res.arrayBuffer())).resize({ width: 512, withoutEnlargement: true }).png().toFile(file)
    }
    pages.push({ illustration: i, text: (ill.alt ?? '').trim(), image: ill.url ? path.resolve(file) : null })
  }
  const e = bu.elements
  const pm = (e.premeet ?? {}) as { words?: { word: string; page?: number }[]; names?: string[] }
  const basis = (e.word_count_basis ?? {}) as { excluded?: number[] }
  const cat = catOf.get(b.id)
  const usage = readPlayUsage(cat?.curation_meta ?? null)
  items.push({
    bookId: b.id, title: b.title, source: b.source, license: b.license, kids: b.age_band === 'kids', seaStage: s.seaStage, catalogId: cat?.id ?? null,
    pagesSha: bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' }))),
    bundle: { revision: bu.revision, status: bu.status, release: e.release ?? null, excluded: basis.excluded ?? [], premeetWords: (pm.words ?? []).map((w) => ({ word: w.word, page: w.page ?? null })), names: pm.names ?? [] },
    usageDraft: usage ? Object.fromEntries(Object.entries(usage).filter(([k]) => ['walk', 'aloud', 'read', 'play_edition'].includes(k))) : null,
    pages,
  })
}
for (let i = 0; i < items.length; i += CHUNK) {
  fs.writeFileSync(path.join(OUT, `chunk-${String(i / CHUNK + FIRST).padStart(2, '0')}.json`), JSON.stringify({ made_at: NOW, items: items.slice(i, i + CHUNK) }, null, 1) + '\n')
}
const stageCount = (list: { seaStage: number | null }[]) => Object.fromEntries(stages.map((st) => [st, list.filter((x) => x.seaStage === st).length]))
fs.writeFileSync(path.join(OUT, 'books.json'), JSON.stringify({ made_at: NOW, pool: pool.length, poolByStage: stageCount(pool), items: items.map(({ pages, ...x }) => ({ ...x, pages: pages.length })) }, null, 1) + '\n')
console.log(JSON.stringify({ pool: pool.length, poolByStage: stageCount(pool), picked: items.length, pickedByStage: stageCount(items), pages: items.reduce((a, x) => a + x.pages.length, 0), chunks: Math.ceil(items.length / CHUNK), premeetWords: items.reduce((a, x) => a + x.bundle.premeetWords.length, 0), released: items.filter((x) => x.bundle.release).length, statuses: [...new Set(items.map((x) => x.bundle.status))] }))
