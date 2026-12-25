// scripts/play/open-books/premeet-names-apply.mts
// 20차 R3 — 계획 파일(premeet-names-plan.json)의 행마다 elements.premeet.names 만 바꾼다(다른 키 그대로 · 삭제 없음).
// 계획 sha = sha256(JSON.stringify(rows.map(r => [bundle_id, current_elements_sha256, names_to_add]).sort())).
// 행마다: 지금 elements_sha256 == current 이고 다시 센 bundleSha256 도 같을 때만 · 새 sha 가 계획의 new_elements_sha256 과 같을 때만 · UPDATE … WHERE id AND elements_sha256 = current.
// 기본은 확인만. 쓰기: --commit --confirm-sha <계획 sha> --backup <파일>(쓰기 전 행 전체).
// 되돌리기: --rollback 과 같은 계획 · 같은 sha — names 를 [] 로, 조건 elements_sha256 = new(0행이면 그 사이 바뀐 것 · 덮지 않음).
// 실행(apps/web): node --env-file=<.env.local> --tls-max-v1.2 <tsx> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/open-books/premeet-names-apply.mts --plan <파일> [--commit --confirm-sha <sha> --backup <파일>] [--rollback]
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import type { SupabaseClient } from '@supabase/supabase-js'
import { bundleSha256 } from '../../../apps/web/src/lib/play-factory/book-bundle-hash'

const { createClient } = createRequire(path.resolve('package.json'))('@supabase/supabase-js')
const args = process.argv.slice(2)
const val = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
if (!url.includes('jajenrevcbmrpaliomxv')) throw new Error('개발 DB 가 아니다')
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) as SupabaseClient
type PlanRow = { bundle_id: string; title: string; current_elements_sha256: string; new_elements_sha256: string; names_to_add: string[] }
const plan = JSON.parse(fs.readFileSync(val('plan') ?? '', 'utf8')) as { rows: PlanRow[] }
const sha = createHash('sha256').update(JSON.stringify(plan.rows.map((r) => [r.bundle_id, r.current_elements_sha256, r.names_to_add]).sort())).digest('hex')
const rollback = args.includes('--rollback')
const commit = args.includes('--commit')
console.log(JSON.stringify({ rows: plan.rows.length, plan_sha: sha, mode: rollback ? 'rollback' : 'apply', commit }))
if (commit && val('confirm-sha') !== sha) { console.error(`계획 sha 가 다르다: 지금 ${sha}`); process.exit(2) }
const backup: unknown[] = []
const todo: { r: PlanRow; elements: Record<string, unknown>; from: string; to: string }[] = []
for (const r of plan.rows) {
  const { data, error } = await db.from('play_book_bundles').select('*').eq('id', r.bundle_id).single()
  if (error) throw new Error(error.message)
  const [from, want] = rollback ? [r.new_elements_sha256, r.current_elements_sha256] : [r.current_elements_sha256, r.new_elements_sha256]
  const e = data.elements as Record<string, unknown>
  if (data.elements_sha256 !== from || bundleSha256(e as never) !== from) { console.log(`건너뜀 ${r.title}: 지금 sha ${data.elements_sha256.slice(0, 12)} ≠ ${from.slice(0, 12)}`); continue }
  const pre = (e.premeet ?? {}) as Record<string, unknown>
  const next = { ...e, premeet: { ...pre, names: rollback ? [] : r.names_to_add } }
  const to = bundleSha256(next as never)
  if (to !== want) { console.log(`건너뜀 ${r.title}: 새 sha ${to.slice(0, 12)} ≠ 계획 ${want.slice(0, 12)}`); continue }
  backup.push(data)
  todo.push({ r, elements: next, from, to })
  console.log(`${commit ? '씀' : '쓸 것'} ${r.title}: names ${JSON.stringify(rollback ? [] : r.names_to_add)} · ${from.slice(0, 12)} → ${to.slice(0, 12)}`)
}
if (commit) {
  const b = val('backup')
  if (!b) throw new Error('--backup <파일> 이 필요하다')
  fs.writeFileSync(b, JSON.stringify({ at: new Date().toISOString(), rows: backup }, null, 1))
  let n = 0
  for (const t of todo) {
    const { data, error } = await db.from('play_book_bundles').update({ elements: t.elements, elements_sha256: t.to }).eq('id', t.r.bundle_id).eq('elements_sha256', t.from).select('id')
    if (error) throw new Error(error.message)
    if (data?.length) n++
    else console.log(`그 사이 바뀜 ${t.r.title} — 덮지 않음`)
  }
  console.log(JSON.stringify({ written: n, of: plan.rows.length }))
}
