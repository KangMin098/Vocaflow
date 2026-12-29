// scripts/play/open-books/dev-unrelease.mts
// 개발 발행 내리기(20차 · 클립 점검에서 뜻 뒤집힘이 나온 책 같은 경우). 꾸러미 한 행 · elements_sha256 조건 UPDATE · 삭제 없음.
// 기본은 계획만: 지금 행·sha 와 계획 sha 를 출력. 쓰기: --commit --confirm-sha <계획 sha>.
// 계획 sha = sha256(JSON.stringify([bundle_id, 지금 elements_sha256, 'unrelease'])).
// 되돌리기: read-aloud-release-r6.mts --only <책 id> (관문을 다시 통과해야 발행된다).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/dev-unrelease.mts --bundle <id> [--commit --confirm-sha <sha>]
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { setDevRelease } from '../../../apps/web/src/lib/play-factory/dev-release-server'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
const id = val('bundle')
if (!id) throw new Error('--bundle <꾸러미 id> 가 필요하다')
const { data: row, error } = await db.from('play_book_bundles').select('id,book_id,status,elements_sha256,elements->release').eq('id', id).single()
if (error) throw new Error(error.message)
const sha = createHash('sha256').update(JSON.stringify([row.id, row.elements_sha256, 'unrelease'])).digest('hex')
console.log(JSON.stringify({ bundle: row.id, book: row.book_id, status: row.status, release: row.release ?? null, elements_sha256: row.elements_sha256, plan_sha: sha }))
if (args.includes('--commit')) {
  if (val('confirm-sha') !== sha) { console.error(`계획 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
  const x = await setDevRelease(row.id, row.elements_sha256, 'unrelease', db)
  console.log(JSON.stringify({ done: true, ...x }))
}
