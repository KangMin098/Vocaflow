// scripts/play/edition/isl12-e2/upload.mjs
// 섬 1·2 새 판 쪽 그림을 book-reader-assets/editions/isl12-e2/<이야기>/<webp sha256>.webp 에 올린다(내용 주소 · upsert:false · 덮지 않음 · 지우기 없음).
// 파일 바이트 sha256 을 uploads.json 과 대조하고 이미 있는 객체는 건너뛴다(재실행 안전). --commit 없으면 대조만(쓰기 0).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 ../../scripts/play/edition/isl12-e2/upload.mjs [--commit]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const ROOT = path.resolve(HERE, '../../../..')
const commit = process.argv.includes('--commit')
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const BUCKET = 'book-reader-assets'
const list = JSON.parse(fs.readFileSync(path.join(HERE, 'uploads.json'), 'utf8'))
for (const u of list) {
  if (!/^editions\/isl12-e2\/unit-fit-[a-z0-9-]+\/[0-9a-f]{64}\.webp$/.test(u.object)) throw new Error(`경로 틀림: ${u.object}`)
  const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, u.local))).digest('hex')
  if (h !== u.sha256 || !u.object.endsWith(`${h}.webp`)) throw new Error(`해시 다름: ${u.local}`)
}
const existing = new Set()
for (const dir of [...new Set(list.map((u) => path.posix.dirname(u.object)))]) {
  const { data, error } = await db.storage.from(BUCKET).list(dir, { limit: 1000 })
  if (error) throw new Error(`목록 실패 ${dir}: ${error.message}`)
  for (const o of data ?? []) existing.add(`${dir}/${o.name}`)
}
let up = 0, skip = 0, fail = 0, bytes = 0
for (const u of list) {
  if (existing.has(u.object)) { skip++; continue }
  existing.add(u.object)
  bytes += u.bytes
  if (!commit) { up++; continue }
  const { error } = await db.storage.from(BUCKET).upload(u.object, fs.readFileSync(path.join(ROOT, u.local)), { contentType: 'image/webp', upsert: false, cacheControl: '31536000' })
  if (error) { fail++; console.error(`실패 ${u.object}: ${error.message}`) } else up++
}
console.log(JSON.stringify({ commit, total: list.length, [commit ? 'uploaded' : 'to_upload']: up, bytes, skipped_existing: skip, failed: fail }))
if (fail) process.exit(1)
