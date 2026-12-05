// scripts/segment/act7/apply-o5-fix.mjs
//
// o5-fix-edits.json 의 낱말 바꾸기를 7막 미발행 초안에 적용한다.
//   1) texts.json body 와 원고(v0~v2 draft.mjs · v3/v4 series-*.txt)를 같이 고친다(원고에서 못 찾으면 경고만).
//   2) --commit: 덮어쓰기 전 DB 행(id, content, content_hash, word_count)을 backups/<시각>.jsonl 에 남기고,
//      status='ready' 인 행만 content=repaginate(body) · content_hash=sha256 · word_count 를 쓴다(발행 글은 건드리지 않는다).
// 재실행 안전: from 이 이미 없고 to 가 있으면 적용된 것으로 건너뛴다.
//
// 실행: node --tls-max-v1.2 scripts/segment/act7/apply-o5-fix.mjs [--edits <json>] [--commit]
//   바뀐 id 는 scripts/segment/act7/o5-fix-ids.txt 에 쓴다(reprocess --ids-file 입력).

import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { loadEnv } from '../../textbook/volume-pool.mjs'
import { repaginate } from '../../textbook/repaginate.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../..')
process.chdir(root)
const argv = process.argv.slice(2)
const commit = argv.includes('--commit')
const ei = argv.indexOf('--edits')
const editsPath = ei >= 0 ? path.resolve(argv[ei + 1]) : path.join(here, 'o5-fix-edits.json')
const { edits } = JSON.parse(fs.readFileSync(editsPath, 'utf8'))

const short = (s) => String(s).replace(/^v\d-/, '')
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')
const texts = {}
const srcFiles = {}
for (const r of [...new Set(edits.map((e) => e.rung))]) {
  const p = path.join(here, `v${r}`, 'texts.json')
  texts[r] = { p, raw: JSON.parse(fs.readFileSync(p, 'utf8')) }
  const dir = path.join(here, `v${r}`)
  srcFiles[r] = fs.readdirSync(dir).filter((f) => f === 'draft.mjs' || /^series-.*\.txt$/.test(f)).map((f) => path.join(dir, f))
}
const srcText = new Map()
for (const fs_ of Object.values(srcFiles)) for (const f of fs_) srcText.set(f, fs.readFileSync(f, 'utf8'))

const touched = new Map() // `${rung}|${title}` → text obj
const problems = []
for (const e of edits) {
  const list = Array.isArray(texts[e.rung].raw) ? texts[e.rung].raw : texts[e.rung].raw.texts
  const t = list.find((x) => x.title === e.title)
  if (!t) { problems.push(`V${e.rung} ${e.title}: 글 없음`); continue }
  const from = e.line != null ? e.line : e.from
  const to = e.line != null ? null : e.to
  const n = t.body.split(from).length - 1
  if (n === 0) {
    if (to && t.body.includes(to)) continue // 이미 적용
    problems.push(`V${e.rung} ${e.title}: 「${from}」 없음`); continue
  }
  if (n > 1) { problems.push(`V${e.rung} ${e.title}: 「${from}」 ${n}번`); continue }
  if (to == null) t.body = t.body.split('\n').filter((l) => l.trim() !== from).join('\n')
  else t.body = t.body.replace(from, to)
  t.word_count = t.body.split(/\s+/).filter(Boolean).length
  t.o5_fix = true
  touched.set(`${e.rung}|${e.title}`, { rung: e.rung, t })
  // 원고: 제목 뒤 첫 위치에서 바꾼다
  let done = false
  for (const f of srcFiles[e.rung]) {
    const s = srcText.get(f)
    const ti = s.indexOf(e.title)
    if (ti < 0) continue
    const fi = s.indexOf(from, ti)
    if (fi < 0) continue
    if (to == null) {
      const ls = s.lastIndexOf('\n', fi)
      const le = s.indexOf('\n', fi)
      srcText.set(f, s.slice(0, ls) + s.slice(le))
    } else srcText.set(f, s.slice(0, fi) + to + s.slice(fi + from.length))
    done = true
    break
  }
  if (!done) problems.push(`(경고) V${e.rung} ${e.title}: 원고 파일에서 「${from}」 못 찾음 — texts.json 만 고침`)
}
for (const p of problems) console.log('  ! ' + p)
if (problems.some((p) => !p.startsWith('(경고)'))) throw new Error('적용 불가 항목이 있다 — 아무것도 쓰지 않았다')
console.log(`고칠 글 ${touched.size}편`)
if (!commit) { console.log('(dry-run) 파일·DB 쓰기 없음'); process.exit(0) }

loadEnv()
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
const items = [...touched.values()].map(({ rung, t }) => ({ rung, t, sid: `original:v${rung}-s7-${short(t.series)}-${t.episode}` }))
const { data: rows, error } = await db.from('library_articles')
  .select('id, source_id, status, content, content_hash, word_count').eq('source', 'original').in('source_id', items.map((i) => i.sid))
if (error) throw new Error('조회 실패: ' + error.message)
const bySid = new Map(rows.map((r) => [r.source_id, r]))
for (const i of items) {
  const r = bySid.get(i.sid)
  if (!r) throw new Error(`${i.sid}: DB 행 없음`)
  if (r.status !== 'ready') throw new Error(`${i.sid}: status=${r.status} — 미발행(ready) 초안만 고친다`)
}
const bdir = path.join(here, 'backups')
fs.mkdirSync(bdir, { recursive: true })
const bpath = path.join(bdir, `o5-fix-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`)
fs.writeFileSync(bpath, items.map((i) => { const r = bySid.get(i.sid); return JSON.stringify({ id: r.id, source_id: r.source_id, content: r.content, content_hash: r.content_hash, word_count: r.word_count }) }).join('\n') + '\n')
console.log('백업 → ' + path.relative(root, bpath))

const ids = []
for (const i of items) {
  const r = bySid.get(i.sid)
  const content = repaginate(String(i.t.body))
  const { data, error: ue } = await db.from('library_articles')
    .update({ content, content_hash: sha256(content), word_count: content.split(/\s+/).filter(Boolean).length })
    .eq('id', r.id).eq('status', 'ready').select('id')
  if (ue || !data?.length) throw new Error(`${r.id} 갱신 실패: ${ue?.message ?? '바뀐 행 0'}`)
  ids.push(r.id)
  console.log(`  ✓ V${i.rung} ${r.id} ${i.t.title}`)
}
for (const [r, { p, raw }] of Object.entries(texts)) fs.writeFileSync(p, JSON.stringify(raw, null, 1))
for (const [f, s] of srcText) fs.writeFileSync(f, s)
fs.writeFileSync(path.join(here, 'o5-fix-ids.txt'), ids.join('\n') + '\n')
console.log(`DB 갱신 ${ids.length}편 · ids → scripts/segment/act7/o5-fix-ids.txt`)
