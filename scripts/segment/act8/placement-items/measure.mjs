// scripts/segment/act8/placement-items/measure.mjs
//
// 8막 ② 배치 진단 문항 점검 — 읽기 전용(SELECT 만). `/start` 가 쓰는 문항 은행
// (vrl_diagnostic_tests is_active·base_v_level → vrl_diagnostic_questions)의 칸별 문항 수·낱말을 재고,
// 초안 후보 낱말(coverage_kid_core_independent 0층 · shared_dictionary V1~V3)을 낸다.
// 실행: node --tls-max-v1.2 scripts/segment/act8/placement-items/measure.mjs  → measure.json
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../../..')
const require = createRequire(path.join(root, 'apps/web/package.json'))
const { createClient } = require('@supabase/supabase-js')

const env = {}
for (const line of fs.readFileSync(path.join(root, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

async function all(q) {
  const out = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await q().range(i, i + 999)
    if (error) throw new Error(error.message)
    out.push(...data)
    if (data.length < 1000) return out
  }
}

const tests = await all(() => db.from('vrl_diagnostic_tests').select('*'))
const active = tests.find((t) => t.is_active && t.test_type === 'base_v_level')
const qs = await all(() =>
  db.from('vrl_diagnostic_questions').select('*').eq('test_id', active.id).order('display_order'),
)
const words = [...new Set(qs.map((q) => q.word))]
const dict = []
for (let i = 0; i < words.length; i += 300) {
  const { data, error } = await db
    .from('shared_dictionary')
    .select('word, v_level, meaning_ko, base_word, inflected_forms')
    .in('word', words.slice(i, i + 300))
  if (error) throw new Error(error.message)
  dict.push(...data)
}
const kid = await all(() => db.from('coverage_kid_core_independent').select('*'))
const cand = await all(() =>
  db
    .from('shared_dictionary')
    .select('word, v_level, meaning_ko, base_word, inflected_forms')
    .gte('v_level', 1)
    .lte('v_level', 3)
    .not('meaning_ko', 'is', null),
)
const kidWords = kid.map((k) => k.word)
const kidDict = []
for (let i = 0; i < kidWords.length; i += 300) {
  const { data, error } = await db
    .from('shared_dictionary')
    .select('word, v_level, meaning_ko, base_word, inflected_forms')
    .in('word', kidWords.slice(i, i + 300))
  if (error) throw new Error(error.message)
  kidDict.push(...data)
}
fs.writeFileSync(
  path.join(here, 'measure.json'),
  JSON.stringify({ tests: tests.map(({ id, test_type, is_active, name }) => ({ id, test_type, is_active, name })), active: active.id, questions: qs, dict, kid, kidDict, cand }, null, 1),
)
console.log({ tests: tests.length, questions: qs.length, kid: kid.length, kidDict: kidDict.length, cand: cand.length })
