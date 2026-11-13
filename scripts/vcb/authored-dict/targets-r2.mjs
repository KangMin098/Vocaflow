// scripts/vcb/authored-dict/targets-r2.mjs
// 읽기 전용 — 2차 대상: 재구성 드라이런(vocab-shelf-rights-20261112.dryrun.json)에서 뜻풀이 출처 미확인으로 막힌 세트의 추가 낱말 중
// 아직 authored 표식이 없는 imported·kice-orphan 사전 행. 뜻·예문 열은 읽지 않는다(독립 작성 유지). 청크 입력(chunk-NN.json)을 쓴다.
//   node --tls-max-v1.2 scripts/vcb/authored-dict/targets-r2.mjs --env-file apps/web/.env.local
import fs from 'node:fs'
const argv = process.argv.slice(2)
const envFile = argv[argv.indexOf('--env-file') + 1]
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const r = JSON.parse(fs.readFileSync('docs/final/review/vocab-shelf-rights-20261112.dryrun.json', 'utf8'))
const words = new Set()
for (const s of r.sets) if (s.status === 'blocked' && s.meaning_provenance && !s.meaning_provenance.passed) for (const w of s.diff.added) words.add(w)
const list = [...words]
const out = []
for (let i = 0; i < list.length; i += 300) {
  const { data, error } = await db.from('shared_dictionary').select('word, source, field_provenance, primary_pos, pos_set, cefr_level, v_level').in('word', list.slice(i, i + 300))
  if (error) throw new Error(error.message)
  for (const d of data ?? []) if (['imported', 'kice-orphan'].includes(d.source) && !(d.field_provenance && 'authored' in d.field_provenance))
    out.push({ word: d.word, primary_pos: d.primary_pos, pos_set: d.pos_set, cefr_level: d.cefr_level, v_level: d.v_level })
}
out.sort((a, b) => a.word.localeCompare(b.word))
const dir = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'scripts/vcb/authored-dict/run-20261113b'
const N = 150
for (let i = 0, k = 0; i < out.length; i += N, k++) fs.writeFileSync(`${dir}/chunk-${String(k).padStart(2, '0')}.json`, JSON.stringify(out.slice(i, i + N), null, 1) + '\n')
console.info(JSON.stringify({ added_words: list.length, targets: out.length, chunks: Math.ceil(out.length / N) }))
