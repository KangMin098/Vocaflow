// scripts/play/curation/runs/20261217-swap9/pool.mjs
// 읽기 전용 — 보충 후보 풀: ready · kids · 선정표 키 없음 · 두 AI kids · 선정표 같은 제목 없음 · 꾸러미 만들 글 충분 → pool.json
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
const D = path.resolve('scripts/play/curation/runs/20261217-swap9')
const RUNS = path.dirname(D)
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const norm = (t) => String(t ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const BOUNDS = [145, 320, 740]
const wcStage = (wc) => (typeof wc !== 'number' ? null : wc <= 0 ? 0 : (() => { const i = BOUNDS.findIndex((b) => wc < b); return i < 0 ? 4 : i + 1 })())
const slate = []
for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('library_books').select('id,title,curation_metadata').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 499)
  if (error) throw new Error(error.message)
  slate.push(...data); if (data.length < 500) break
}
const slateTitles = new Set(slate.map((b) => norm(b.title)))
const info = new Map()
const walk = (o, run) => { if (Array.isArray(o)) o.forEach((x) => walk(x, run)); else if (o && typeof o === 'object') { if (o.id && (o.type === 'story' || o.type === 'info')) info.set(o.id, { ...o, run }); Object.values(o).forEach((v) => walk(v, run)) } }
for (const d of fs.readdirSync(RUNS)) for (const f of ['slate_candidates.json', 'agree.json']) if (fs.existsSync(path.join(RUNS, d, f))) walk(JSON.parse(fs.readFileSync(path.join(RUNS, d, f), 'utf8')), d)
const pool = []
for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('library_books').select('id,title,source,word_count,illustrations,curation_metadata').eq('status', 'ready').eq('age_band', 'kids').is('curation_metadata->play_slate_p500', null).range(from, from + 499)
  if (error) throw new Error(error.message)
  for (const b of data) {
    const cm = b.curation_metadata ?? {}
    const agree = cm.kid_judge_ai?.agree ?? cm.kid_judge_quality?.agree ?? null
    const pages = (b.illustrations ?? []).sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0)).map((i) => (i.alt ?? '').trim())
    const words = pages.join(' ').split(/\s+/).filter(Boolean).length
    const textOk = pages.length >= 4 && pages.length <= 40 && pages.filter(Boolean).length >= Math.ceil(pages.length * 0.6)
    const c = info.get(b.id)
    pool.push({ id: b.id, title: b.title, source: b.source, word_count: b.word_count, wc_stage: wcStage(b.word_count), agree, has_judge: !!(cm.kid_judge_ai || cm.kid_judge_quality || cm.kid_judge),
      dupTitle: slateTitles.has(norm(b.title)), pages: pages.length, textWords: words, textOk, cand: c ? { stage: c.stage ?? c.rule_stage, type: c.type, stem: c.stem, stem_loop: c.stem_loop, shelf: c.shelf, run: c.run } : null })
  }
  if (data.length < 500) break
}
fs.writeFileSync(path.join(D, 'pool.json'), JSON.stringify(pool, null, 1))
const ok = pool.filter((p) => p.agree === 'kids' && !p.dupTitle && p.textOk && p.textWords >= 20)
const g = {}; for (const p of ok) { const k = p.cand ? `${p.cand.stage}:${p.cand.type}` : `wc${p.wc_stage}:?`; g[k] = (g[k] ?? 0) + 1 }
console.log({ total: pool.length, agreeKids: pool.filter((p) => p.agree === 'kids').length, ok: ok.length, grid: g })
