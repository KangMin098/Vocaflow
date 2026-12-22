// scripts/play/own-stories/upload-pages.mjs
// 승인 마(2026-12-22 사용자 승인) — build-books.mts 가 만든 쪽 그림을 book-reader-assets/own-stories/ 에 올린다.
// 파일 바이트 sha256 을 uploads.json 과 대조하고, 이미 있는 객체는 건너뛴다(upsert 안 함 · 재실행 안전).
// 실행(apps/web): node --env-file=.env.local ../../scripts/play/own-stories/upload-pages.mjs <uploads.json> [--commit]
//   --commit 없으면 대조만(쓰기 0).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const [file, flag] = process.argv.slice(2)
if (!file) throw new Error('사용: upload-pages.mjs <uploads.json> [--commit]')
const commit = flag === '--commit'
const BUCKET = 'book-reader-assets'
const list = JSON.parse(fs.readFileSync(file, 'utf8'))
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// 대조: 객체 경로가 own-stories/<id>/<sha>.webp 이고 파일 바이트 해시가 같아야 한다
for (const u of list) {
  if (!/^own-stories\/[a-z0-9-]+\/[0-9a-f]{64}\.webp$/.test(u.object)) throw new Error(`경로 틀림: ${u.object}`)
  const h = crypto.createHash('sha256').update(fs.readFileSync(u.local)).digest('hex')
  if (h !== u.sha256 || !u.object.endsWith(`${h}.webp`)) throw new Error(`해시 다름: ${u.local}`)
}
const existing = new Set()
for (const dir of [...new Set(list.map((u) => path.posix.dirname(u.object)))]) {
  const { data, error } = await db.storage.from(BUCKET).list(dir, { limit: 1000 })
  if (error) throw new Error(`목록 실패 ${dir}: ${error.message}`)
  for (const o of data ?? []) existing.add(`${dir}/${o.name}`)
}
let up = 0, skip = 0, fail = 0
for (const u of list) {
  if (existing.has(u.object)) { skip++; continue }
  existing.add(u.object) // 같은 그림을 여러 쪽에 쓰면 객체는 하나
  if (!commit) { up++; continue }
  const { error } = await db.storage.from(BUCKET).upload(u.object, fs.readFileSync(u.local), { contentType: 'image/webp', upsert: false, cacheControl: '31536000' })
  if (error) { fail++; console.error(`실패 ${u.object}: ${error.message}`) } else up++
}
console.log(JSON.stringify({ commit, total: list.length, [commit ? 'uploaded' : 'to_upload']: up, skipped_existing: skip, failed: fail }))
if (fail) process.exit(1)
