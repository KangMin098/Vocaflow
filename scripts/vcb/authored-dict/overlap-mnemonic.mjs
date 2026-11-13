// scripts/vcb/authored-dict/overlap-mnemonic.mjs
// 읽기 전용 — 새 기억법이 백업된 원본 기억법과 정규화 후 같은지(또는 거의 같은지) 센다. 원본 텍스트는 출력하지 않는다.
import fs from 'node:fs'
const argv = process.argv.slice(2)
for (const line of fs.readFileSync(argv[argv.indexOf('--env-file') + 1], 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const norm = (s) => String(s ?? '').toLowerCase().replace(/[\s.,!?'"·()\-→+~:;]/g, '')
const dir = 'scripts/vcb/authored-dict/run-20261113-mn'
const rows = []
for (const f of fs.readdirSync(dir).filter((f) => /^chunk-\d\d\.out\.json$/.test(f)).sort())
  for (const r of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'))) if (r.mnemonic_ko) rows.push(r)
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const orig = new Map()
for (let i = 0; i < rows.length; i += 300) {
  const { data, error } = await db.from('_dict_authored_backup_20261113').select('word, original').in('word', rows.slice(i, i + 300).map((r) => r.word))
  if (error) throw new Error(error.message)
  for (const d of data) orig.set(d.word, d.original?.mnemonic_ko ?? '')
}
const same = [], near = []
for (const r of rows) {
  const a = norm(r.mnemonic_ko), b = norm(orig.get(r.word))
  if (!b) continue
  if (a === b) same.push(r.word)
  else if (a.length > 12 && (b.includes(a) || a.includes(b))) near.push(r.word)
}
console.info(JSON.stringify({ checked: rows.length, identical: same.length, contained: near.length, words: [...same, ...near] }))
