// scripts/play/open-books/export-r5.mts
// 열리는 책 5차 — 두 AI 판정 자료 내보내기(읽기만 · DB 쓰기 0). 쪽 글·그림 주소·내려 받은 그림(png)·쪽 해시를 묶는다.
//   own  : 자체 이야기 30편(library_books manual own-island1-*) — 내용 질문·글·그림 대조
//   walk : 그림 산책 꾸러미(plan-walk-20261221.json, My parents 제외) — 쪽마다 가리킬 것
//   asb  : 새 본문 16권(curation_metadata.sourcing.round play-open-books-r4, ready) — 꾸러미 초안·쓰임·질문·대조
// 그림은 <out>/img/<book8>/<idx>.png 로 저장(판정자가 직접 연다). 쪽 해시 = bookPagesSha(DB 쪽 글·그림 주소).
// 실행(apps/web): node --env-file=.env.local <tsx> --tsconfig tsconfig.json ../../scripts/play/open-books/export-r5.mts --out <폴더>
// 재실행 안전(있는 그림은 다시 받지 않는다).
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { bookPagesSha } from '../../../apps/web/src/lib/play-factory/open-book-sha'
import { sortedIlls } from '../../../apps/web/src/lib/play-factory/open-book-eval'
import { readPlayUsage, usageHasDevUse } from '../../../apps/web/src/lib/play-content/storyweaver-usage'

const req = createRequire(path.resolve('package.json'))
const { createClient } = req('@supabase/supabase-js')
const sharp = req('sharp')
const args = process.argv.slice(2)
const OUT = args[args.indexOf('--out') + 1]
if (!OUT || OUT.startsWith('--')) throw new Error('--out <폴더>')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const ROOT = path.resolve('../..')
const MY_PARENTS = '2db34622'

type Book = { id: string; title: string; source: string; source_id: string; status: string; age_band: string | null; license: string | null; illustrations: unknown }
async function books(q: (b: any) => any): Promise<Book[]> {
  const { data, error } = await q(db.from('library_books').select('id,title,source,source_id,status,age_band,license,illustrations'))
  if (error) throw new Error(error.message)
  return data
}
async function usageOf(ids: string[]) {
  const { data, error } = await db.from('library_seed_catalog').select('imported_book_id,curation_meta').in('imported_book_id', ids)
  if (error) throw new Error(error.message)
  return new Map((data ?? []).map((r: { imported_book_id: string; curation_meta: unknown }) => [r.imported_book_id, usageHasDevUse(readPlayUsage(r.curation_meta))]))
}
async function pack(b: Book, usage: Map<string, boolean>) {
  const ills = sortedIlls(b.illustrations)
  const dir = path.join(OUT, 'img', b.id.slice(0, 8))
  fs.mkdirSync(dir, { recursive: true })
  const pages = []
  for (const [i, ill] of ills.entries()) {
    const file = path.join(dir, `${i}.png`)
    if (ill.url && !fs.existsSync(file)) {
      const res = await fetch(ill.url)
      if (!res.ok) throw new Error(`그림 받기 실패 ${b.title} ${i}: ${res.status}`)
      await sharp(Buffer.from(await res.arrayBuffer())).resize({ width: 900, withoutEnlargement: true }).png().toFile(file)
    }
    pages.push({ illustration: i, text: (ill.alt ?? '').trim(), url: ill.url ?? null, image: ill.url ? file : null })
  }
  return { bookId: b.id, title: b.title, source_id: b.source_id, status: b.status, kids: b.age_band === 'kids', license: b.license, usageDevOk: usage.get(b.id) ?? false, pagesSha: bookPagesSha(ills.map((i) => ({ text: i.alt ?? '', url: i.url ?? '' }))), pages }
}

fs.mkdirSync(OUT, { recursive: true })
const own = await books((q) => q.eq('source', 'manual').like('source_id', 'own-island1-%').order('source_id'))
const walkPlan = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/usage/plan-walk-20261221.json'), 'utf8')).rows as { book_id: string }[]
const walkIds = walkPlan.map((r) => r.book_id).filter((id) => !id.startsWith(MY_PARENTS))
const walk = await books((q) => q.in('id', walkIds))
const asb = await books((q) => q.eq('source', 'african_storybook').eq('status', 'ready').eq('curation_metadata->sourcing->>round', 'play-open-books-r4'))
const usage = await usageOf([...own, ...walk, ...asb].map((b) => b.id))
for (const [name, list] of [['own', own], ['walk', walk], ['asb', asb]] as const) {
  const items = []
  for (const b of list) items.push(await pack(b, usage))
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ made_at: new Date().toISOString(), items }, null, 1) + '\n')
  console.log(`${name}: ${items.length}권 · 쪽 ${items.reduce((a, x) => a + x.pages.length, 0)} · 쓰임 개발판정 ${items.filter((x) => x.usageDevOk).length}`)
}
