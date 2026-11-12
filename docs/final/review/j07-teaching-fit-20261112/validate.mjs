// D:/workspace/vf-j07-teaching-20261112/validate.mjs — 축 D 검수 JSON 엄격 검증
import fs from 'node:fs'
const items = JSON.parse(fs.readFileSync(new URL('./items.json', import.meta.url), 'utf8'))
const ROLES = { 'r5-cm-teach-1': 'model_explanation', 'r5-cm-guided-1': 'guided_practice' }
const C = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6']
const file = process.argv[2]; const errs = []
let r; try { r = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) } catch (e) { console.log(JSON.stringify({ file, ok: false, errors: ['parse:' + e.message] })); process.exit(1) }
const keys = (o, k) => { const x = Object.keys(o ?? {}).sort().join(); if (x !== [...k].sort().join()) errs.push(`keys:${x}`) }
keys(r, ['schema', 'agent', 'model', 'session_note', 'pack_sha256', 'human_review_claimed', 'items'])
if (r.schema !== 'vocaflow.j07-teaching-fit-review/1') errs.push('schema')
if (!['codex', 'claude'].includes(r.agent)) errs.push('agent')
if (r.pack_sha256 !== items.pack_sha256) errs.push('pack_sha256')
if (r.human_review_claimed !== false) errs.push('human_review_claimed')
if (!Array.isArray(r.items) || r.items.length !== 2) errs.push('items.length')
const verdicts = {}
for (const [id, role] of Object.entries(ROLES)) {
  const it = (r.items ?? []).find((x) => x.id === id); if (!it) { errs.push(`missing:${id}`); continue }
  keys(it, ['id', 'role', 'verdict', 'criteria', 'defects', 'note'])
  if (it.role !== role) errs.push(`role:${id}`)
  keys(it.criteria, C)
  for (const c of C) if (!['pass', 'fail'].includes(it.criteria?.[c])) errs.push(`criterion:${id}:${c}`)
  if (!Array.isArray(it.defects)) { errs.push(`defects:${id}`); continue }
  for (const d of it.defects) {
    keys(d, ['criterion', 'severity', 'location', 'issue', 'proposed_fix'])
    if (!C.includes(d.criterion) || !['P0', 'P1', 'P2'].includes(d.severity) || !d.issue || !d.proposed_fix) errs.push(`defect:${id}`)
  }
  const blocking = it.defects.some((d) => d.severity !== 'P2')
  const allPass = C.every((c) => it.criteria?.[c] === 'pass')
  const expect = allPass && !blocking ? 'pass' : 'fail'
  if (it.verdict !== expect) errs.push(`verdict_inconsistent:${id}:${it.verdict}!=${expect}`)
  for (const c of C) if (it.criteria?.[c] === 'fail' && !it.defects.some((d) => d.criterion === c && d.severity !== 'P2')) errs.push(`fail_without_blocking_defect:${id}:${c}`)
  if (!it.note || it.note.length < 10) errs.push(`note:${id}`)
  verdicts[id] = it.verdict
}
console.log(JSON.stringify({ file, agent: r.agent, ok: errs.length === 0, errors: errs, verdicts }))
process.exit(errs.length ? 1 : 0)
