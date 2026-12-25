import fs from 'node:fs'
import crypto from 'node:crypto'
const c = JSON.parse(fs.readFileSync('meaning.json','utf8')), s = JSON.parse(fs.readFileSync('meaning-story.json','utf8'))
const by = new Map()
for (const [set, m] of [['clear', c], ['story', s]]) for (const r of m.unrelease_plan.rows) { if (!by.has(r.bundle_id)) by.set(r.bundle_id, { ...r, why: [] }); by.get(r.bundle_id).why.push(...r.why.map((w) => `${set} ${w}`)) }
const rows = [...by.values()].sort((p, q) => p.bundle_id.localeCompare(q.bundle_id))
const plan_sha = crypto.createHash('sha256').update(JSON.stringify(rows.map((p) => [p.bundle_id, p.expected_sha, 'unrelease']))).digest('hex')
const nameOnly = [...c.rows, ...s.rows].filter((r) => r.result === 'mismatch' && !r.meaning).map((r) => `${r.title} ${r.id.split('/').pop()}: 「${r.text}」→「${r.heard}」`)
const out = { at: new Date().toISOString(), scope: 'dev 열린 책 중 narration_v2 문장 있는 85권 · clear 958클립 + story 82클립 전부(표본 아님)', models: { clear: c.models, story: s.models }, rule: c.unrelease_plan.rule, totals: { clear: { sentences: c.sentences, ok: c.ok, kinds: c.kinds }, story: { sentences: s.sentences, ok: s.ok, kinds: s.kinds } }, plan_sha, books: rows.length, rows, name_only_not_in_plan: nameOnly, apply: 'admin apps/web: dev-unrelease.mts --bundle <id> --commit --confirm-sha <책별 sha> 를 책마다(책별 sha = sha256(JSON.stringify([id, expected_sha, "unrelease"])))' }
for (const r of rows) r.book_sha = crypto.createHash('sha256').update(JSON.stringify([r.bundle_id, r.expected_sha, 'unrelease'])).digest('hex')
fs.writeFileSync('unrelease-plan-21.json', JSON.stringify(out, null, 1))
console.log(plan_sha); for (const r of rows) console.log(r.title, r.bundle_id.slice(0,8), r.expected_sha.slice(0,8), 'book_sha', r.book_sha.slice(0,8), '\n  ', r.why.join('\n   ')); console.log('이름만:', nameOnly)
