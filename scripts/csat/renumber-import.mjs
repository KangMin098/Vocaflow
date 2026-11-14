// scripts/csat/renumber-import.mjs
//
// **문장 번호 맞추기 드레인 — 3단계(import).** 검사를 통과한 `<id>.out.json` 을 **새 판본으로 추가**한다. (트랙 A · A8 가)
//
// · 기존 판본 행은 읽기만 한다 — 덮어쓰지도 지우지도 않는다. 새 행은 `status = 'in_review'`, `source = SOURCE_TAG` 다.
//   **발행(published)으로 바꾸지 않는다** — 화면은 최신 발행 판본을 읽으므로 이 적재만으로는 학습자 화면이 바뀌지 않는다.
//   발행 전환은 탐구 자료(분석 판본에 결속 — `lookupInquiry`)를 stale 로 만들 수 있어 별도 결정 사항이다.
// · 새 판본 번호 = 그 문항의 지금 최대 판본 + 1. 내용 칸(CONTENT_FIELDS)만 out 의 것, 나머지 칸은 기준 판본에서 그대로 복사.
// · 재실행 안전: 같은 문항에 같은 `source` 의 행이 이미 있으면 건너뛴다. 기준 판본이 그 사이 바뀌었으면(더 새 발행 판본이 생김) 건너뛴다.
//   건너뛴 수와 사유를 출력한다.
// · 기본은 예행(아무것도 쓰지 않음). 쓰려면 `--commit`.
// · `--sql <파일>` — 같은 적재를 하는 SQL(재실행 안전 · 복구 SQL 주석 포함)을 파일로 남긴다(기록용).
//
//   node --tls-max-v1.2 scripts/csat/renumber-import.mjs --work D:/tmp/renumber                 # 예행
//   node --tls-max-v1.2 scripts/csat/renumber-import.mjs --work D:/tmp/renumber --commit --sql supabase/migrations/<이름>.sql

import fs from 'node:fs'
import path from 'node:path'

import { CONTENT_FIELDS, applyDrops, maskedContent } from './renumber-lib.mjs'

export const SOURCE_TAG = 'renumber-skeleton-20261114'

for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.resolve(f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {
    /* 없으면 다음 후보 */
  }
}
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? null : process.argv[i + 1]
}
const work = arg('work') ? path.resolve(arg('work')) : null
if (!work) throw new Error('--work <폴더> 가 필요하다')
const COMMIT = process.argv.includes('--commit')
const SQL_OUT = arg('sql')
const INDEX_ONLY = process.argv.includes('--include-index-only')

const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const COPY = ['time_budget_sec', 'difficulty', 'required_vocab', 'answer_unknown', 'body_recovered', 'analyst_run', 'units_version', 'units_hash']
const lit = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const stats = { inserted: 0, would: 0, skipExisting: 0, skipBaseMoved: 0, skipInvalid: 0, skipUnchanged: 0, skipIndexOnly: 0, failed: 0 }
const sql = []
const done = []
for (const f of fs.readdirSync(work).filter((x) => x.endsWith('.out.json')).sort()) {
  const out = JSON.parse(fs.readFileSync(path.join(work, f), 'utf8'))
  const inFile = path.join(work, f.replace(/\.out\.json$/, '.json'))
  if (!fs.existsSync(inFile)) { stats.skipInvalid++; console.log(`  건너뜀 ${out.id}: 입력 파일 없음`); continue }
  const input = JSON.parse(fs.readFileSync(inFile, 'utf8'))
  // 검사기의 핵심 조건을 여기서도 다시 본다 — 검사를 안 돌리고 적재하는 길을 막는다
  let basis
  try { basis = applyDrops(input.analysis, out.drops) } catch { basis = null }
  if (out.id !== input.id || !basis || maskedContent(out.analysis) !== maskedContent(basis)) { stats.skipInvalid++; console.log(`  건너뜀 ${input.id}: 번호 말고 다른 글자가 바뀌었다`); continue }
  if (JSON.stringify(out.analysis) === JSON.stringify(input.analysis)) { stats.skipUnchanged++; continue }
  // 글은 그대로이고 번호 칸(sentence_index)만 바뀐 문항은 새 판본을 만들지 않는다 — 그 칸은 문항 화면이 읽지 않는다(골격 굽기도 쓰지 않는다).
  //   학습자에게 보이는 것이 없는 판본을 검수 대기열에 쌓지 않으려는 것이다. 그래도 넣으려면 --include-index-only
  const noIndex = (a) => JSON.stringify(a, (k, v) => (k === 'sentence_index' ? undefined : v))
  if (!INDEX_ONLY && noIndex(out.analysis) === noIndex(input.analysis)) { stats.skipIndexOnly++; continue }
  const { data: rows, error } = await db.from('csat_item_analyses').select(`id, version, status, source, ${COPY.join(', ')}`).eq('item_id', input.id).order('version', { ascending: false })
  if (error) throw new Error(`${input.id}: ${error.message}`)
  if (rows.some((r) => r.source === SOURCE_TAG)) { stats.skipExisting++; continue }
  const latestPublished = rows.find((r) => r.status === 'published')
  if (!latestPublished || latestPublished.id !== input.base.analysis_id) { stats.skipBaseMoved++; console.log(`  건너뜀 ${input.id}: 기준 판본(v${input.base.version})이 더 이상 최신 발행 판본이 아니다`); continue }
  const version = rows[0].version + 1
  const row = { item_id: input.id, version, status: 'in_review', source: SOURCE_TAG, ...Object.fromEntries(COPY.map((k) => [k, latestPublished[k]])), ...Object.fromEntries(CONTENT_FIELDS.map((k) => [k, out.analysis[k]])) }
  // 기록용 SQL — 기준 판본에서 복사하고 내용 칸만 바꾼다. 같은 source 의 행이 있으면 아무것도 넣지 않는다
  sql.push(
    `insert into public.csat_item_analyses (item_id, version, status, source, ${COPY.join(', ')}, ${CONTENT_FIELDS.join(', ')})\n` +
    `select b.item_id, ${version}, 'in_review', ${lit(SOURCE_TAG)}, ${COPY.map((k) => `b.${k}`).join(', ')}, ` +
    CONTENT_FIELDS.map((k) => (typeof out.analysis[k] === 'string' || out.analysis[k] == null ? lit(out.analysis[k]) : `${lit(JSON.stringify(out.analysis[k]))}::jsonb`)).join(', ') +
    `\n  from public.csat_item_analyses b\n where b.id = ${lit(input.base.analysis_id)}\n   and not exists (select 1 from public.csat_item_analyses x where x.item_id = b.item_id and x.source = ${lit(SOURCE_TAG)});`,
  )
  if (!COMMIT) { stats.would++; done.push(`${input.id} v${input.base.version}→v${version}`); continue }
  const ins = await db.from('csat_item_analyses').insert(row).select('id, version')
  if (ins.error) { stats.failed++; console.log(`  실패 ${input.id}: ${ins.error.message}`); continue }
  stats.inserted++
  done.push(`${input.id} v${input.base.version}→v${version}`)
}
if (SQL_OUT && sql.length) {
  const head = [
    `-- ${SQL_OUT.replace(/\\\\/g, '/')}`,
    `-- 분석 글의 문장 번호를 화면(골격) 번호에 맞춘 새 판본 ${sql.length}건 — status 'in_review' · source '${SOURCE_TAG}'. 개발 DB 전용.`,
    `-- 적용 경로: scripts/csat/renumber-import.mjs --commit (이 파일은 같은 적재의 기록 — 다시 실행해도 같은 source 의 행이 있으면 아무것도 넣지 않는다).`,
    `-- 기존 판본 행은 바꾸지 않는다(추가만). 발행 전환은 하지 않는다.`,
    `-- 복구: delete from public.csat_item_analyses where source = '${SOURCE_TAG}' and status = 'in_review';  -- 이번에 추가한 행만 · 실행은 별도 승인`,
    '',
  ]
  fs.writeFileSync(path.resolve(SQL_OUT), `${head.join('\n')}\n${sql.join('\n\n')}\n`)
}
console.log(`${COMMIT ? '적재' : '예행(쓰지 않음)'}: 추가 ${COMMIT ? stats.inserted : stats.would} · 건너뜀 — 이미 있음 ${stats.skipExisting} · 기준 판본 바뀜 ${stats.skipBaseMoved} · 검사 불통과 ${stats.skipInvalid} · 바뀐 것 없음 ${stats.skipUnchanged} · 번호 칸만 바뀜 ${stats.skipIndexOnly} · 실패 ${stats.failed}`)
if (done.length) console.log(done.join(' · '))
