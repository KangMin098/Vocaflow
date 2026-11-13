// scripts/vcb/own-topics/export.mjs
// 읽기 전용 — Vocaflow 자체 주제 분류 드레인 입력. 뜻 출처가 검증된 낱말(ai-generated·derivational-seed·authored)만.
// 외부 Oxford 주제 매핑(dictionary_word_categories source=imported)은 읽지 않는다 — 독립 분류를 위해.
//   node --tls-max-v1.2 scripts/vcb/own-topics/export.mjs --env-file apps/web/.env.local
import fs from 'node:fs'
const argv = process.argv.slice(2)
for (const line of fs.readFileSync(argv[argv.indexOf('--env-file') + 1], 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const out = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('shared_dictionary')
    .select('word, source, field_provenance, primary_pos, meaning_ko, v_level, archived')
    .order('word').range(from, from + 999)
  if (error) throw new Error(error.message)
  if (!data.length) break
  for (const d of data) {
    if (d.archived || !d.meaning_ko || d.v_level == null || d.v_level > 11) continue
    const verified = ['ai-generated', 'derivational-seed'].includes(d.source) || (d.field_provenance && typeof d.field_provenance.authored === 'string')
    if (verified) out.push({ word: d.word, pos: d.primary_pos, meaning_ko: d.meaning_ko, v_level: d.v_level })
  }
}
const dir = 'scripts/vcb/own-topics/run-20261113'
const N = 2000
for (let i = 0, k = 0; i < out.length; i += N, k++) fs.writeFileSync(`${dir}/chunk-${String(k).padStart(2, '0')}.json`, JSON.stringify(out.slice(i, i + N)) + '\n')
console.info(JSON.stringify({ words: out.length, chunks: Math.ceil(out.length / N) }))
