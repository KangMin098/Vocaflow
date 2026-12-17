// scripts/play/curation/runs/20261217-quality/gen.mjs
// 품질 보정 SQL 생성 — audit.json · dup-drop.json · judge-a/b.json · 이전 회차 후보 파일로 apply.sql · changes.json · grid.json 을 쓴다.
// DB 쓰기는 apply.sql 실행 때만. 모든 문은 키 추가·조건부(read-compare) — 삭제 없음 · status 변경 없음 · play_book_bundles 미접촉.
// 실행: node scripts/play/curation/runs/20261217-quality/gen.mjs
import fs from 'node:fs'
import path from 'node:path'

const D = path.resolve('scripts/play/curation/runs/20261217-quality')
const RUNS = path.dirname(D)
const J = (f) => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8'))
const audit = J('audit.json')
const dupDrop = J('dup-drop.json')
const A = new Map(J('judge-a.json').map((x) => [x.id, x]))
const B = new Map(J('judge-b.json').map((x) => [x.id, x]))
const AT = '2026-12-17T12:00:00.000Z'
const APPROVAL = 'play-curation-20261217-quality'
const q = (s) => `'${String(s).replace(/'/g, "''")}'`
const byId = new Map(audit.rows.map((r) => [r.id, r]))
const sql = ['-- play slate 품질 보정 20261217 — 중복 판본·나이대·단계·보강 (총 500 유지). 키 추가/조건부만, 삭제 없음.']
const changes = []
// apply.mjs 용 연산 — { id, set: {경로: 값}, absent: 경로(이미 있으면 건너뜀), expect?: {경로: 값}, age_band? }
const ops = []

const exclude = (id, reason, why) => {
  const r = byId.get(id)
  // 발행본은 중복일 때만(다른 판도 발행이면) 제외 — 이번 회차 발행본 제외 0건
  if (r.status === 'published') throw new Error(`published exclude blocked: ${r.title}`)
  sql.push(`update library_books set curation_metadata = jsonb_set(curation_metadata, '{play_slate_p500,excluded}', ${q(JSON.stringify(reason))}::jsonb, true) where id = ${q(id)} and status <> 'published' and curation_metadata ? 'play_slate_p500' and not (curation_metadata->'play_slate_p500' ? 'excluded');`)
  ops.push({ id, absent: 'play_slate_p500.excluded', expect: { play_slate_p500: 'present' }, not_published: true, set: { 'play_slate_p500.excluded': reason } })
  changes.push({ op: 'exclude', id, title: r.title, source: r.source, stage: r.stage, type: r.type, reason, why })
}

// 1. 중복 판본
for (const id of dupDrop) {
  const g = audit.dups.find((x) => x.some((r) => r.id === id))
  const keep = g.find((r) => !dupDrop.includes(r.id))
  exclude(id, 'duplicate_quality_20261217', `same work kept: ${keep.id} (${keep.source}, ${keep.status}, bundle=${keep.has_bundle})`)
}
// 2. 나이대
for (const r of audit.rows.filter((x) => x.age_band === 'teen' && !dupDrop.includes(x.id))) exclude(r.id, 'age_band_quality_20261217', 'age_band=teen')
const keptPublishedNonKids = []
for (const [id, a] of A) {
  const b = B.get(id)
  const r = byId.get(id)
  const both = a.verdict === 'kids' && b?.verdict === 'kids'
  const rec = { at: AT, agree: both ? 'kids' : null, review: 'ai_review', approval: APPROVAL,
    claude: { actor: 'ai:claude-subagent:kid-judge', ai_model: 'claude-sonnet', review: 'ai_review', verdict: a.verdict, reasons: a.reasons, flag_pages: a.flag_pages ?? [] },
    codex: { actor: 'ai:codex-cli:kid-judge', ai_model: 'codex', review: 'ai_review', verdict: b?.verdict ?? null, reasons: b?.reasons ?? null, flag_pages: b?.flag_pages ?? [] } }
  sql.push(`update library_books set curation_metadata = jsonb_set(coalesce(curation_metadata,'{}'::jsonb), '{kid_judge_quality}', ${q(JSON.stringify(rec))}::jsonb, true) where id = ${q(id)} and not (coalesce(curation_metadata,'{}'::jsonb) ? 'kid_judge_quality');`)
  ops.push({ id, absent: 'kid_judge_quality', set: { kid_judge_quality: rec } })
  if (both) {
    if (r.age_band == null) {
      sql.push(`update library_books set age_band = 'kids' where id = ${q(id)} and age_band is null;`)
      ops.push({ id, age_band: 'kids' })
      changes.push({ op: 'age_band', id, title: r.title, prev: null, next: 'kids', basis: 'two_ai_agree' })
    } else changes.push({ op: 'age_band_keep', id, title: r.title, age_band: r.age_band, note: 'both kids but column not null — left as is' })
  } else if (r.status === 'published') {
    keptPublishedNonKids.push({ id, title: r.title, a: a.verdict, b: b?.verdict })
  } else exclude(id, 'age_band_quality_20261217', `two-AI not both kids: claude=${a.verdict} codex=${b?.verdict}`)
}
// 3. 단계 — 원천 수준이 없고 낱말 수 규칙과 크게 어긋나는 책만
const stageFix = []
for (const r of audit.mismatch) {
  if (dupDrop.includes(r.id) || changes.some((c) => c.op === 'exclude' && c.id === r.id)) continue
  const hasSource = r.sw_level != null || r.reading_level != null
  if (hasSource) { stageFix.push({ ...r, action: 'report_only', why: 'source level present' }); continue }
  const next = r.wc_stage
  sql.push(`update library_books set curation_metadata = jsonb_set(jsonb_set(jsonb_set(curation_metadata, '{play_slate_p500,stage_prev}', ${r.stage}::text::jsonb, true), '{play_slate_p500,stage}', ${next}::text::jsonb, true), '{play_slate_p500,stage_basis}', '"word_count_v1_quality_20261217"'::jsonb, true) where id = ${q(r.id)} and (curation_metadata->'play_slate_p500'->>'stage')::int = ${r.stage} and not (curation_metadata->'play_slate_p500' ? 'stage_prev');`)
  ops.push({ id: r.id, absent: 'play_slate_p500.stage_prev', expect: { 'play_slate_p500.stage': r.stage }, set: { 'play_slate_p500.stage_prev': r.stage, 'play_slate_p500.stage': next, 'play_slate_p500.stage_basis': 'word_count_v1_quality_20261217' } })
  changes.push({ op: 'stage', id: r.id, title: r.title, source: r.source, word_count: r.word_count, prev: r.stage, next, why: 'no source level; word_count rule' })
  stageFix.push({ ...r, action: 'fixed', next })
}
// 4. 보강 — 이전 회차 후보 파일의 두 AI 일치 kids 책
const info = new Map()
const walk = (o, run) => { if (Array.isArray(o)) o.forEach((x) => walk(x, run)); else if (o && typeof o === 'object') { if (o.id && (o.type === 'story' || o.type === 'info')) info.set(o.id, { ...o, run }); Object.values(o).forEach((v) => walk(v, run)) } }
for (const d of fs.readdirSync(RUNS)) for (const f of ['slate_candidates.json', 'agree.json']) if (fs.existsSync(path.join(RUNS, d, f))) walk(JSON.parse(fs.readFileSync(path.join(RUNS, d, f), 'utf8')), d)
const norm = (t) => String(t ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const slateTitles = new Set(audit.rows.map((r) => norm(r.title)))
const need = changes.filter((c) => c.op === 'exclude').length
const pri = (p) => (p.c.stage === 4 && p.c.type === 'info' ? 0 : p.c.stage === 0 ? 1 : p.c.type === 'info' ? 2 : 3)
const pool = audit.pool.filter((p) => info.has(p.id) && !slateTitles.has(norm(p.title))).map((p) => ({ ...p, c: info.get(p.id) }))
  .sort((x, y) => pri(x) - pri(y) || (x.c.stage === 4 ? 1 : 0) - (y.c.stage === 4 ? 1 : 0) || x.id.localeCompare(y.id))
if (pool.length < need) throw new Error(`pool ${pool.length} < need ${need}`)
const SHELF = { info: '과학·자연', story: '이야기' }
for (const p of pool.slice(0, need)) {
  const stage = p.c.stage ?? p.c.rule_stage
  const stem = p.c.stem === true
  const loop = stem && typeof p.c.stem_loop === 'string' && p.c.stem_loop !== 'disagree' ? p.c.stem_loop : null
  const v = { at: AT, stem: stem && loop != null, type: p.c.type, shelf: p.c.shelf ?? SHELF[p.c.type], stage, review: 'ai_review', approval: APPROVAL, stem_loop: loop, basis: `candidates:${p.c.run}` }
  sql.push(`update library_books set curation_metadata = jsonb_set(coalesce(curation_metadata,'{}'::jsonb), '{play_slate_p500}', ${q(JSON.stringify(v))}::jsonb, true) where id = ${q(p.id)} and status = 'ready' and age_band = 'kids' and not (coalesce(curation_metadata,'{}'::jsonb) ? 'play_slate_p500');`)
  ops.push({ id: p.id, absent: 'play_slate_p500', ready_kids: true, set: { play_slate_p500: v } })
  changes.push({ op: 'add', id: p.id, title: p.title, source: p.source, word_count: p.word_count, stage, type: v.type, stem: v.stem, run: p.c.run })
}
const grid = (rs) => { const g = {}; for (const r of rs) { const k = `${r.stage}:${r.type}`; g[k] = (g[k] ?? 0) + 1 } return Object.fromEntries(Object.entries(g).sort()) }
const out = new Set(changes.filter((c) => c.op === 'exclude').map((c) => c.id))
const after = audit.rows.filter((r) => !out.has(r.id)).map((r) => { const s = changes.find((c) => c.op === 'stage' && c.id === r.id); return s ? { ...r, stage: s.next } : r })
  .concat(changes.filter((c) => c.op === 'add'))
fs.writeFileSync(path.join(D, 'apply.json'), JSON.stringify(ops, null, 1))
fs.writeFileSync(path.join(D, 'apply.sql'), sql.join('\n') + '\n')
fs.writeFileSync(path.join(D, 'changes.json'), JSON.stringify({ changes, stage_review: stageFix, kept_published_not_both_kids: keptPublishedNonKids }, null, 1))
fs.writeFileSync(path.join(D, 'grid.json'), JSON.stringify({ before: { total: audit.rows.length, grid: grid(audit.rows) }, after: { total: after.length, grid: grid(after) } }, null, 1))
console.log({ excl: need, add: changes.filter((c) => c.op === 'add').length, stage: changes.filter((c) => c.op === 'stage').length, after: after.length, keptPublishedNonKids, before: grid(audit.rows), afterGrid: grid(after) })
