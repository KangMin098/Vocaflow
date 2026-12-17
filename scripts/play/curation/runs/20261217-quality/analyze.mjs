// scripts/play/curation/runs/20261217-quality/analyze.mjs
// Play 500 선정표 품질 점검 — 읽기 전용(SELECT). 중복 판본·나이대·단계 불일치·보강 후보 풀을 audit.json 으로 쓴다.
// 실행: node --tls-max-v1.2 scripts/play/curation/runs/20261217-quality/analyze.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const OUT = path.resolve('scripts/play/curation/runs/20261217-quality')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const BOUNDS = [145, 320, 740]
export const wcStage = (wc) => (typeof wc !== 'number' ? null : wc <= 0 ? 0 : (() => { const i = BOUNDS.findIndex((b) => wc < b); return i < 0 ? 4 : i + 1 })())
const norm = (t) => String(t ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const COLS = 'id,title,source,status,age_band,word_count,curation_metadata'
const all = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('library_books').select(COLS).not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 999)
  if (error) throw new Error(error.message)
  all.push(...data)
  if (data.length < 1000) break
}
const slate = all.filter((b) => !('excluded' in b.curation_metadata.play_slate_p500))
const ids = slate.map((b) => b.id)
const cat = new Map()
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db.from('library_seed_catalog').select('imported_book_id,curation_meta').in('imported_book_id', ids.slice(i, i + 100))
  if (error) throw new Error(error.message)
  for (const r of data) cat.set(r.imported_book_id, r.curation_meta ?? {})
}
// 꾸러미 유무 — play_book_bundles 읽기만(쓰지 않는다)
const bundle = new Set()
async function loadBundles(list) {
  for (let i = 0; i < list.length; i += 100) {
    const { data, error } = await db.from('play_book_bundles').select('book_id').in('book_id', list.slice(i, i + 100))
    if (error) throw new Error(error.message)
    for (const r of data) bundle.add(r.book_id)
  }
}
await loadBundles(ids)
const rows = slate.map((b) => {
  const s = b.curation_metadata.play_slate_p500
  const cm = cat.get(b.id) ?? {}
  const sw = b.curation_metadata?.storyweaver?.level ?? cm.storyweaver?.level ?? null
  return { id: b.id, title: b.title, source: b.source, status: b.status, age_band: b.age_band, word_count: b.word_count, stage: s.stage, type: s.type, stem: s.stem,
    sw_level: sw, reading_level: cm.reading_level ?? null, open_sea_stage: cm.open_sea_stage ?? null, wc_stage: wcStage(b.word_count), has_bundle: bundle.has(b.id),
    kid_agree: b.curation_metadata?.kid_judge_ai?.agree ?? null }
})
const groups = new Map()
for (const r of rows) { const k = norm(r.title); groups.set(k, [...(groups.get(k) ?? []), r]) }
const dups = [...groups.values()].filter((g) => g.length > 1)
const mismatch = rows.filter((r) => r.wc_stage != null && Math.abs(r.wc_stage - r.stage) > 1)
// 보강 후보 풀: ready · kids · 선정표 키 없음 · 두 AI 일치 kids
const pool = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('library_books').select(COLS).eq('status', 'ready').eq('age_band', 'kids').is('curation_metadata->play_slate_p500', null).range(from, from + 999)
  if (error) throw new Error(error.message)
  pool.push(...data.filter((b) => b.curation_metadata?.kid_judge_ai?.agree === 'kids').map((b) => ({ age_band: b.age_band, id: b.id, title: b.title, source: b.source, word_count: b.word_count, wc_stage: wcStage(b.word_count) })))
  if (data.length < 1000) break
}
await loadBundles(pool.map((p) => p.id))
for (const p of pool) p.has_bundle = bundle.has(p.id)
const grid = (rs) => { const g = {}; for (const r of rs) { const k = `${r.stage}:${r.type}`; g[k] = (g[k] ?? 0) + 1 } return g }
fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify({ at: new Date().toISOString(), slate_count: rows.length, grid: grid(rows), rows, dups, mismatch, pool }, null, 1))
console.log({ slate: rows.length, dups: dups.length, mismatch: mismatch.length, nonKids: rows.filter((r) => r.age_band !== 'kids').length, pool: pool.length, grid: grid(rows) })
