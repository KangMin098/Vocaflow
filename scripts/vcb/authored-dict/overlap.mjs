// scripts/vcb/authored-dict/overlap.mjs
// 읽기 전용 — 최종 payload(검수 수정 반영본)의 예문(영·한)·설명이 원본 사전 값과 정규화 후 같은지 대조한다.
// 원본 텍스트·키 값은 출력하지 않는다(건수와 낱말만). 결과는 validation.json 의 overlap_words 에 합쳐 build-sql 이 제외에 쓴다.
//
//   node --tls-max-v1.2 scripts/vcb/authored-dict/overlap.mjs --env-file apps/web/.env.local [--run run-20261113]
//
// 동일 문자열 대조는 복제의 최소 검사일 뿐 권리 적격성 전체를 증명하지 않는다.
import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
const arg = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined)
const dir = path.resolve('scripts/vcb/authored-dict', arg('run') ?? 'run-20261113')
const norm = (s) => String(s ?? '').toLowerCase().replace(/[\s.,!?'"·()\-]/g, '')

const envFile = arg('env-file')
if (!envFile) { console.error('--env-file 필요'); process.exit(1) }
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const rows = JSON.parse(fs.readFileSync(path.join(dir, 'payload.json'), 'utf8'))
const orig = new Map()
for (let i = 0; i < rows.length; i += 300) {
  const { data, error } = await client.from('shared_dictionary')
    .select('word, source, field_provenance, example_en, example_ko, korean_learner_note, meanings_ko')
    .in('word', rows.slice(i, i + 300).map((r) => r.word))
  if (error) throw new Error(error.message)
  for (const d of data ?? []) orig.set(d.word, d)
}

const out = { example_identical: [], example_ko_identical: [], note_identical: [], sense_example_identical: [] }
let found = 0, target = 0
for (const r of rows) {
  const o = orig.get(r.word)
  if (!o) continue
  found++
  if (['imported', 'kice-orphan'].includes(o.source) && !(o.field_provenance && 'authored' in o.field_provenance)) target++
  const en = new Set([r.example_en, ...r.meanings_ko.map((m) => m.example)].filter(Boolean).map(norm))
  const ko = new Set([r.example_ko, ...r.meanings_ko.map((m) => m.example_ko)].filter(Boolean).map(norm))
  const oEn = [o.example_en, ...(Array.isArray(o.meanings_ko) ? o.meanings_ko.map((m) => m?.example) : [])].filter(Boolean).map(norm).filter(Boolean)
  if (o.example_en && en.has(norm(o.example_en))) out.example_identical.push(r.word)
  else if (oEn.some((x) => en.has(x))) out.sense_example_identical.push(r.word)
  if (o.example_ko && norm(o.example_ko) && ko.has(norm(o.example_ko))) out.example_ko_identical.push(r.word)
  if (o.korean_learner_note && r.korean_learner_note && norm(o.korean_learner_note) === norm(r.korean_learner_note)) out.note_identical.push(r.word)
}

const vf = path.join(dir, 'validation.json')
const v = fs.existsSync(vf) ? JSON.parse(fs.readFileSync(vf, 'utf8')) : {}
// build-sql 은 example_identical·note_identical 을 제외한다 — 영·한·뜻별 예문 동일도 같은 목록에 합친다.
v.overlap_words = {
  example_identical: [...new Set([...out.example_identical, ...out.sense_example_identical, ...out.example_ko_identical])].sort(),
  note_identical: out.note_identical.sort(),
}
v.overlap_payload = { checked_at_rows: rows.length, found, target, counts: Object.fromEntries(Object.entries(out).map(([k, a]) => [k, a.length])) }
fs.writeFileSync(vf, JSON.stringify(v, null, 2) + '\n')
console.info(JSON.stringify({ ...v.overlap_payload, words: v.overlap_words }, null, 2))
