// scripts/lcp/storyweaver-backfill.mjs
//
// 이미 적재된 StoryWeaver 책에 공급 토대를 채운다(2026-12-08 StoryWeaver 설계 1단계).
//   - curation_metadata.publication_attribution (vocaflow/book-attribution@1) — 키 하나만 더한다
//   - illustrations · cover_image_url → book-reader-assets 의 SHA-256 내용 주소(원천 주소는 source_url 로 보존)
//   - --clear-audio 일 때만 audio_url 을 비운다(Readalong 낭독 · 값 제거라 별도 사용자 승인 뒤에만)
// 본문·챕터·상태(status)·발행 여부는 건드리지 않는다 — reprocess-book 은 status 를 ready 로 되돌리므로 쓰지 않는다.
//
// 실행: pnpm dlx tsx scripts/lcp/storyweaver-backfill.mjs [--book <id>] [--commit] [--clear-audio]
// 기본 dry-run(받기·검증만, 업로드·쓰기 없음). 재실행 안전: 같은 바이트는 같은 키, 같은 출처는 같은 값.
// 한 권이라도 실패하면 그 책만 건너뛰고 사유를 남긴다(외부/자체 주소를 섞어 쓰지 않는다).

import fs from 'node:fs'
import path from 'node:path'

const envPath = path.resolve('apps/web/.env.local')
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}

const DEV_PROJECT_REF = 'jajenrevcbmrpaliomxv'
const argv = process.argv.slice(2)
const commit = argv.includes('--commit')
const clearAudio = argv.includes('--clear-audio')
const only = argv.includes('--book') ? argv[argv.indexOf('--book') + 1] : null
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) { console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 없음'); process.exit(1) }
if (commit && !url.includes(DEV_PROJECT_REF)) { console.error(`개발 DB(${DEV_PROJECT_REF})가 아니면 쓰지 않는다`); process.exit(3) }

const { createClient } = await import('@supabase/supabase-js')
const { ingestFromStoryWeaver, mergeAttributionMetadata, archiveBookImages } = await import('@vocaflow/library-pipeline')
const { storageUploader } = await import('../../apps/web/src/lib/library/picture-book-assets.ts')
const db = createClient(url, key, { auth: { persistSession: false } })

let query = db.from('library_books').select('id, title, source_id, status, audio_url, illustrations, cover_image_url, curation_metadata').eq('source', 'storyweaver').order('id')
if (only) query = query.eq('id', only)
const { data: books, error } = await query
if (error) { console.error(error.message); process.exit(1) }

// dry-run 은 업로드하지 않는다 — 받은 바이트의 해시로 만들 주소만 계산한다.
const upload = commit ? storageUploader(db) : async (k) => `${new URL(url).origin}/storage/v1/object/public/book-reader-assets/${k}`
const report = { mode: commit ? 'commit' : 'dry-run', clearAudio, done: [], skipped: [] }
for (const book of books) {
  try {
    const raw = await ingestFromStoryWeaver(book.source_id)
    // 기존 행의 쪽 수·순서를 기준으로 삼는다. 다시 받은 책과 쪽 수가 다르면 원천이 바뀐 것 — 멈춘다.
    const stored = Array.isArray(book.illustrations) ? book.illustrations : []
    if (stored.length !== (raw.illustrations ?? []).length) throw new Error(`쪽 수 불일치(저장 ${stored.length} · 원천 ${(raw.illustrations ?? []).length}) — 재처리 필요`)
    const archived = await archiveBookImages({ ...raw, illustrations: stored.map((item, i) => ({ ...item, source_url: item.source_url ?? raw.illustrations[i].url })) }, { upload })
    const merged = mergeAttributionMetadata(book.curation_metadata, raw)
    const update = {
      illustrations: archived.illustrations,
      ...(archived.cover_image_url ? { cover_image_url: archived.cover_image_url } : {}),
      ...(merged ? { curation_metadata: merged } : {}),
      ...(clearAudio ? { audio_url: null } : {}),
    }
    if (commit) {
      const { error: upErr } = await db.from('library_books').update(update).eq('id', book.id)
      if (upErr) throw new Error(upErr.message)
    }
    report.done.push({ id: book.id, title: book.title, pages: archived.illustrations.length, credit: raw.publication_attribution?.credit ?? null, audio_cleared: clearAudio && !!book.audio_url })
    console.log(`  ok   ${book.title} — ${archived.illustrations.length}p${clearAudio && book.audio_url ? ' · audio cleared' : ''}`)
  } catch (e) {
    report.skipped.push({ id: book.id, title: book.title, reason: e instanceof Error ? e.message : String(e) })
    console.log(`  skip ${book.title} — ${e instanceof Error ? e.message : e}`)
  }
}
const out = path.resolve(`scripts/lcp/sourcing/runs/${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-storyweaver-backfill-${report.mode}.json`)
fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n')
console.log(`${report.mode}: done=${report.done.length} skipped=${report.skipped.length} → ${path.relative(process.cwd(), out)}`)
