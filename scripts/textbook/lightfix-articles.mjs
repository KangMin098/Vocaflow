// scripts/textbook/lightfix-articles.mjs
//
// **「고치면 되는 지문」 을 고친 글 → library_articles 새 행(S42).** 원래 글 · 원장 · 문항은 그대로 둔다(기존 행 수정 · 삭제 0).
// 규칙: ./_lightfix.mjs(순수 · 시험) · 설계 vocaflow-csat-redesign-20261114/_f/s36/LIGHT_FIX_PATH.md
// 입력: --dir <폴더> 에 LIST.json(지금 판정 light_fix 구간 · 원래 구간 글자 · 판정) 과 chunk-NN.out.json(고친 결과).
// 넣는 것: article_compose_batches 한 행(없을 때만) + 고친 글 한 행씩(status queued — 원장 판정 전에는 은행에 쓰이지 않는다).
//
// 실행:
//   pnpm dlx tsx scripts/textbook/lightfix-articles.mjs --dir <…/_f/s42/lightfix> --out <미리보기.json> [--commit]
// 재실행 안전: 같은 입력 → 같은 id(source_id = original:fix-<구간 id>) · 넣은 글은 「같은 source_id 가 이미 있음」 으로 빠진다.

import fs from 'node:fs'
import path from 'node:path'

import { arg, serviceDb, writeJson } from './_bank.mjs'
import { planLightfixArticle } from './_lightfix.mjs'
import { sha256, stableUuid } from './_newtext.mjs'

const dir = arg('dir')
const out = arg('out')
const COMMIT = process.argv.includes('--commit')
if (!dir || !out) {
  console.error('--dir <LIST.json · chunk-NN.out.json 폴더> --out <미리보기.json> 이 필요하다')
  process.exit(2)
}
const list = JSON.parse(fs.readFileSync(path.join(dir, 'LIST.json'), 'utf8'))
const fixes = new Map()
const sessions = new Map()
for (const f of fs.readdirSync(dir).filter((f) => /^chunk-\d+\.out\.json$/.test(f)).sort()) {
  const o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
  for (const it of o.items ?? []) {
    fixes.set(it.key, it)
    sessions.set(it.key, o.reviser_session ?? f)
  }
}

const db = await serviceDb()
const existing = []
for (let last = null; ; ) {
  let q = db.from('library_articles').select('id, source_id, content').eq('source', 'original').order('id').limit(500)
  if (last) q = q.gt('id', last)
  const { data, error } = await q
  if (error) throw new Error(`library_articles: ${error.message}`)
  existing.push(...data)
  if (data.length < 500) break
  last = data[data.length - 1].id
}
const existingIds = new Set(existing.map((a) => a.source_id))
const existingBodies = new Set(existing.map((a) => sha256(String(a.content ?? ''))))
const batchId = stableUuid(`batch|lightfix|${path.basename(path.resolve(dir))}`)

const rows = []
const dropped = []
const levels = new Map()
for (const item of list.items) {
  const p = planLightfixArticle({ item, fix: fixes.get(item.key), batchId, reviserSession: sessions.get(item.key) ?? null, existingIds, existingBodies })
  if (p.dropped) dropped.push({ ...p.dropped, level: item.level })
  else {
    rows.push(p.row)
    levels.set(p.row.id, item.level)
  }
}
const count = (xs, k) => xs.reduce((m, x) => ((m[k(x)] = (m[k(x)] ?? 0) + 1), m), {})
const summary = {
  listed: list.items.length,
  with_fix: list.items.filter((i) => fixes.has(i.key)).length,
  insert_rows: rows.length,
  by_level: count(rows, (r) => levels.get(r.id)),
  dropped: dropped.length,
  dropped_reasons: count(dropped.flatMap((d) => d.why), (w) => w.replace(/\(.*\)$/, '')),
  dropped_by_level: count(dropped, (d) => d.level),
}
writeJson(out, { note: COMMIT ? 'S42 --commit' : '미리보기 — 쓰지 않았다', compose_batch: { id: batchId }, summary, dropped, rows })
console.log(JSON.stringify(summary, null, 1))
if (!COMMIT) {
  console.log('미리보기 — 쓰지 않았다(쓰려면 --commit)')
  process.exit(0)
}
if (!rows.length) {
  console.log('넣을 글 0 — 쓰지 않았다')
  process.exit(0)
}
const { data: haveBatch, error: eb } = await db.from('article_compose_batches').select('id').eq('id', batchId).maybeSingle()
if (eb) throw new Error(`article_compose_batches: ${eb.message}`)
if (!haveBatch) {
  const { error } = await db.from('article_compose_batches').insert({ id: batchId, topic: `지문 관문 light_fix 고친 글(S42) — ${rows.length}편(원장 판정 전)`, status: 'done' })
  if (error) throw new Error(`묶음 넣기: ${error.message}`)
  console.log(`묶음 1행을 넣었다 — ${batchId}`)
}
let inserted = 0
for (let i = 0; i < rows.length; i += 100) {
  const { error } = await db.from('library_articles').insert(rows.slice(i, i + 100))
  if (error) throw new Error(`글 행 넣기(${i}~): ${error.message} — 앞의 ${inserted}행은 들어갔다 · 다시 돌리면 들어간 것은 건너뛴다`)
  inserted += Math.min(100, rows.length - i)
}
const back = []
const ids = rows.map((r) => r.id)
for (let i = 0; i < ids.length; i += 200) {
  const { data, error } = await db.from('library_articles').select('id, content, compose_batch_id, status, source, license_class, adapted_from_id').in('id', ids.slice(i, i + 200))
  if (error) throw new Error(`다시 읽기: ${error.message}`)
  back.push(...data)
}
const want = new Map(rows.map((r) => [r.id, r]))
const bad = back.filter((b) => sha256(b.content) !== sha256(want.get(b.id).content) || b.compose_batch_id !== batchId || b.status !== 'queued' || b.source !== 'original' || b.license_class !== 'cc0' || b.adapted_from_id !== want.get(b.id).adapted_from_id)
console.log(`확인 — 넣은 ${inserted} · 다시 읽음 ${back.length} · 어긋남 ${bad.length}`)
if (back.length !== inserted || bad.length) process.exit(1)
