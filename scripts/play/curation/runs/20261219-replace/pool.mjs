// scripts/play/curation/runs/20261219-replace/pool.mjs
// 읽기 전용 — 보충 후보 풀: ready/published · kids · 선정표 키 없음 · playLicenseOk · 권리 기록 pass(법률 확인·SA 아님, 시드 보류 아님)
// · 출처 표기 · 선정표(제외 포함)에 같은 제목 없음 · 꾸러미 만들 글 충분 → pool.json
// 실행: node --tls-max-v1.2 scripts/play/curation/runs/20261219-replace/pool.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { playLicenseOk } from '../../../../../apps/web/src/lib/play-factory/play-license.ts'

const D = path.resolve('scripts/play/curation/runs/20261219-replace')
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

// 이전 런의 후보 분류(stage·type·stem) — slate_candidates.json · agree.json
const info = new Map()
const walk = (o, run) => { if (Array.isArray(o)) o.forEach((x) => walk(x, run)); else if (o && typeof o === 'object') { if (o.id && (o.type === 'story' || o.type === 'info')) info.set(o.id, { ...o, run }); Object.values(o).forEach((v) => walk(v, run)) } }
for (const d of fs.readdirSync(RUNS)) for (const f of ['slate_candidates.json', 'agree.json']) if (fs.existsSync(path.join(RUNS, d, f))) walk(JSON.parse(fs.readFileSync(path.join(RUNS, d, f), 'utf8')), d)

const rows = []
for (const st of ['ready', 'published']) {
  for (let from = 0; ; from += 500) {
    const { data, error } = await db.from('library_books').select('id,title,source,source_url,status,license,word_count,illustrations,curation_metadata').eq('status', st).eq('age_band', 'kids').is('curation_metadata->play_slate_p500', null).range(from, from + 499)
    if (error) throw new Error(error.message)
    rows.push(...data); if (data.length < 500) break
  }
}
const seeds = new Map()
const ids = rows.map((r) => r.id)
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db.from('library_seed_catalog').select('imported_book_id,curation_meta').in('imported_book_id', ids.slice(i, i + 100))
  if (error) throw new Error(error.message)
  for (const r of data) seeds.set(r.imported_book_id, r.curation_meta?.rights ?? null)
}
const pool = []
for (const b of rows) {
  const cm = b.curation_metadata ?? {}
  const r = cm.rights
  const seed = seeds.has(b.id) ? seeds.get(b.id) : undefined
  const recordVerdict = r?.candidate_verdict?.verdict ?? null
  const seedVerdict = seed?.verdict ?? null
  const rightsIssues = []
  if (!playLicenseOk(b.license)) rightsIssues.push(`license(${b.license})`)
  if (!r) rightsIssues.push('no_rights_record')
  else if (recordVerdict !== 'pass') rightsIssues.push(`record(${recordVerdict})`)
  if (r?.needs_legal_check === true) rightsIssues.push('needs_legal_check')
  if (r?.share_alike === true) rightsIssues.push('share_alike')
  if (seedVerdict && seedVerdict !== 'pass') rightsIssues.push(`seed_${seedVerdict}`)
  if (!cm.attribution?.text) rightsIssues.push('no_attribution')
  const judge = cm.kid_judge_ai ?? cm.kid_judge_quality ?? null
  const agree = judge?.agree ?? null
  const ills = [...(b.illustrations ?? [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0))
  const pages = ills.map((i) => (i.alt ?? '').trim())
  const words = pages.join(' ').split(/\s+/).filter(Boolean).length
  const maxSentence = Math.max(0, ...pages.flatMap((p) => p.split(/(?<=[.!?])\s+/).map((s) => s.length)))
  const textOk = pages.length >= 4 && pages.length <= 40 && pages.filter(Boolean).length >= Math.ceil(pages.length * 0.6)
  const c = info.get(b.id)
  pool.push({
    id: b.id, title: b.title, source: b.source, status: b.status, license: b.license, word_count: b.word_count, wc_stage: wcStage(b.word_count),
    agree, has_judge: !!judge, created_by_children: !!(cm.created_by_children ?? cm.storyweaver?.created_by_children ?? cm.source_meta?.created_by_children),
    rightsIssues, dupTitle: slateTitles.has(norm(b.title)), pages: pages.length, textWords: words, maxSentence, textOk,
    cand: c ? { stage: c.stage ?? c.rule_stage, type: c.type, stem: c.stem, stem_loop: c.stem_loop, shelf: c.shelf, run: c.run } : null,
  })
}
fs.writeFileSync(path.join(D, 'pool.json'), JSON.stringify(pool, null, 1) + '\n')
const ok = pool.filter((p) => !p.rightsIssues.length && !p.dupTitle && p.textOk && p.textWords >= 20 && p.maxSentence <= 400)
const g = {}; for (const p of ok) { const k = `${p.cand ? `${p.cand.stage}:${p.cand.type}${p.cand.stem ? ':stem' : ''}` : `wc${p.wc_stage}:?`}|${p.agree ?? 'nojudge'}`; g[k] = (g[k] ?? 0) + 1 }
console.log({ total: pool.length, rightsClean: pool.filter((p) => !p.rightsIssues.length).length, ok: ok.length })
console.log(Object.entries(g).sort().map(([k, v]) => `${k}=${v}`).join('  '))
const sam = pool.filter((p) => /samoosa/i.test(p.title)); console.log('samoosas', sam)
