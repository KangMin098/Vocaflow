// scripts/vcb/authored-dict/export-mnemonic.mjs
// 읽기 전용 — 자체 작성으로 기억법(mnemonic_ko)이 비워진 낱말 중 원래 기억법이 있던 것(복원 대상)을 내보낸다.
// 원본 기억법 텍스트는 내보내지 않는다(독립 작성). 현재 사전의 자체 작성 뜻·품사만 싣는다.
//   node --tls-max-v1.2 scripts/vcb/authored-dict/export-mnemonic.mjs --env-file apps/web/.env.local
import fs from 'node:fs'
const argv = process.argv.slice(2)
for (const line of fs.readFileSync(argv[argv.indexOf('--env-file') + 1], 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const words = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('_dict_authored_backup_20261113').select('word, original').order('word').range(from, from + 999)
  if (error) throw new Error(error.message)
  if (!data.length) break
  for (const r of data) if (typeof r.original?.mnemonic_ko === 'string' && r.original.mnemonic_ko.trim()) words.push(r.word)
}
const out = []
for (let i = 0; i < words.length; i += 300) {
  const { data, error } = await db.from('shared_dictionary').select('word, primary_pos, meaning_ko, mnemonic_ko').in('word', words.slice(i, i + 300))
  if (error) throw new Error(error.message)
  for (const d of data) if (!d.mnemonic_ko) out.push({ word: d.word, pos: d.primary_pos, meaning_ko: d.meaning_ko })
}
out.sort((a, b) => a.word.localeCompare(b.word))
const dir = 'scripts/vcb/authored-dict/run-20261113-mn'
for (let i = 0, k = 0; i < out.length; i += 1000, k++) fs.writeFileSync(`${dir}/chunk-${String(k).padStart(2, '0')}.json`, JSON.stringify(out.slice(i, i + 1000)) + '\n')
console.info(JSON.stringify({ targets: out.length }))
