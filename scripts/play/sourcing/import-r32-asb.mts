// scripts/play/sourcing/import-r32-asb.mts
// 32차 ① (12-27 23:05 조율 1 · 상시 승인 범위 — 삭제 없는 개발 DB 행 넣기) — 열린 바다 단계 4(ASB 수준 5)·단계 1(수준 1)에 새 책을 들인다. import-r4-asb 와 같은 권리 판정.
//   1) ASB readbook.php 뒷표지에서 라이선스 문구를 읽는다(asbLicense — NC·SA·ND 를 놓치지 않는 판정). CC BY 가 아니면 넣지 않는다.
//   2) library_seed_catalog 에 행(upsertSeedRows · 이미 있으면 건너뜀) → library_books 에 queued 행(같은 source/source_id 있으면 건너뜀) → 카탈로그 연결.
//   3) 본문·그림 처리는 이 스크립트가 아니라 scripts/lcp/reprocess-book.mjs <id> --commit(그림은 book-reader-assets 에 내용 주소로 보관).
// 개발 DB(jajenrevcbmrpaliomxv)만. 기본은 대조만(쓰기 0). --commit 일 때만 쓴다. 재실행 안전.
// 실행(apps/web): node --env-file=.env.local <tsx> --tsconfig tsconfig.json ../../scripts/play/sourcing/import-r32-asb.mts --ids 52517,51081 [--commit]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { asbLicense } from '../../lcp/sourcing/tools/asb-license.mjs'
import { upsertSeedRows } from '../../../apps/web/src/lib/library/seed-fetchers/upsert'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const ids = (args[args.indexOf('--ids') + 1] ?? '').split(',').filter(Boolean)
const commit = args.includes('--commit')
if (!ids.length) throw new Error('--ids 필요')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// 제목은 카탈로그(library_seed_catalog · 이미 쌓인 목록)에서 — readbook.php 응답에는 제목 태그가 없다
const { data: catRows, error: catErr } = await db.from('library_seed_catalog').select('source_id,title').eq('source', 'african_storybook').in('source_id', ids)
if (catErr) throw new Error(catErr.message)
const titleOf = (id: string) => decode(String((catRows ?? []).find((c: { source_id: string }) => c.source_id === id)?.title ?? '')).replace(/\'/g, "'").trim()
const out: Record<string, unknown>[] = []
for (const id of ids) {
  const res = await fetch('https://www.africanstorybook.org/read/readbook.php', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'VocaflowCatalog/1.0 (research)' }, body: `id=${id}&d=0&a=1` })
  const page = await res.text()
  await sleep(1100)
  const i = page.indexOf('You are free to download')
  const back = i >= 0 ? decode(page.slice(i, i + 1500).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ') : ''
  const lic = asbLicense(back)
  const title = titleOf(id)
  const author = back.match(/Author -\s*([^\n]+)/)?.[1]?.trim() ?? null
  const illus = back.match(/Illustration -\s*([^\n]+)/)?.[1]?.trim() ?? null
  const year = Number(back.match(/©[^\n]*?(\d{4})/)?.[1]) || null
  const sourceUrl = `https://www.africanstorybook.org/read/readbook.php?id=${id}`
  const ccBy = !!lic && /^CC BY \d/.test(lic.label)
  const row = { id, title, author, illustrator: illus, year, license: lic?.label ?? null, evidence: lic?.raw ?? null, ok: ccBy && !!title }
  if (!row.ok) { out.push({ ...row, action: 'skip(라이선스·제목 확인 실패)' }); continue }
  const seed = {
    source: 'african_storybook', source_id: id, title, author, author_birth_year: null, author_death_year: null, language: 'en', genre: 'Picture book',
    subjects: [], popularity_rank: null, cover_url: null, source_url: sourceUrl, published_year: year, word_count: null, description: null, est_v_level: null,
    curation_meta: { content_type: 'book', illustrator: illus, license: lic!.label, license_url: lic!.url, license_evidence: `readbook.php back cover: "${lic!.raw}"`, copyright_line: back.match(/©[^\n]*/)?.[0]?.trim() ?? null, harvest: { scopes: ['play-open-books-r32:open-sea-stage1-4'], harvested_at: '2026-12-22' } },
  }
  const { data: existing } = await db.from('library_books').select('id,status').eq('source', 'african_storybook').eq('source_id', id).maybeSingle()
  if (!commit) { out.push({ ...row, action: existing ? `기존 책 ${existing.status}` : '넣을 예정' }); continue }
  const s = await upsertSeedRows(db, 'african_storybook', [seed], { dryRun: false })
  let bookId = existing?.id ?? null
  if (!existing) {
    const { data, error } = await db.from('library_books').insert({
      source: 'african_storybook', source_id: id, title, author, license: lic!.label, language: 'en', copyright_safe_in_kr: true, status: 'queued', age_band: 'kids',
      curation_metadata: { sourcing: { round: 'play-open-books-r32', approval: '상시 승인(개발 DB 행 넣기) · 12-27 23:05 조율 1', license_evidence: lic!.raw, source_url: sourceUrl, picked_by: 'claude-opus-5-5(제목 사전 거름 · 내용 판정은 혼자 읽기 판정)', file: 'scripts/play/sourcing/import-r32-asb.ids.json' } },
    }).select('id').single()
    if (error) throw new Error(`library_books 넣기 실패(${title}): ${error.message}`)
    bookId = data.id
    const { error: linkErr } = await db.from('library_seed_catalog').update({ imported_to_books: true, imported_book_id: bookId }).eq('source', 'african_storybook').eq('source_id', id)
    if (linkErr) throw new Error(`카탈로그 연결 실패(${title}): ${linkErr.message}`)
  }
  out.push({ ...row, seed: s, book_id: bookId, action: existing ? `기존 ${existing.status}` : '넣음(queued)' })
}
console.log(JSON.stringify({ commit, books: out }, null, 1))
if (commit) fs.writeFileSync(path.resolve('../../scripts/play/sourcing/import-r32-asb.result.json'), JSON.stringify({ at: new Date().toISOString(), books: out }, null, 1) + '\n')
