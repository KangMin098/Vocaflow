// scripts/source-genre/origin-host-class.mjs
//
// 기출 출처 증거 주소의 호스트 갈래 붙이기(19:40) — knowledge_csat_origins.evidence[i].url → knowledge_csat_origin_host 한 행.
// 규칙은 _host-class.mjs(호스트 · 증거 종류 규칙 · 맞은 규칙 이름을 rule 에 남김). 기본 dry-run: 갈래별 · 호스트별 수 + 규칙 못 맞춘(default) 호스트 목록.
// --commit 이면 넣되 이미 있는 (passage_sha256, evidence_index) 행은 건드리지 않는다(재실행 안전 · 사람이 고친 값 보호). 전제: 마이그레이션 20261122229000.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/origin-host-class.mjs [--commit] [--run host-01]

import { arg, flag, serviceDb } from '../textbook/_bank.mjs'
import { classifyHost } from './_host-class.mjs'

const commit = flag('commit')
const run = arg('run') ?? 'host-01'
const db = await serviceDb()
const origins = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('knowledge_csat_origins').select('passage_sha256, evidence').order('passage_sha256').range(from, from + 999)
  if (error) throw error
  origins.push(...data)
  if (data.length < 1000) break
}

const rows = []
let noUrl = 0
for (const o of origins) {
  ;(o.evidence ?? []).forEach((e, i) => {
    const c = e?.url ? classifyHost(e.url, e.kind) : null
    if (!c) { noUrl++; return }
    rows.push({ passage_sha256: o.passage_sha256, evidence_index: i, url: e.url, host: c.host, evidence_kind: e.kind ?? null, host_class: c.host_class, rule: c.rule, run_id: run })
  })
}
const byClass = {}, byHost = {}, defaults = {}
for (const r of rows) {
  byClass[r.host_class] = (byClass[r.host_class] ?? 0) + 1
  const k = `${r.host_class} ${r.host}`
  byHost[k] = (byHost[k] ?? 0) + 1
  if (r.rule.startsWith('default')) defaults[r.host] = (defaults[r.host] ?? 0) + 1
}
let inserted = null
if (commit) {
  inserted = 0
  for (let i = 0; i < rows.length; i += 500) {
    const { data, error } = await db.from('knowledge_csat_origin_host').upsert(rows.slice(i, i + 500), { onConflict: 'passage_sha256,evidence_index', ignoreDuplicates: true }).select('evidence_index')
    if (error) throw error
    inserted += data.length
  }
}
const sorted = (o) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]))
console.log(JSON.stringify({
  commit, run, origins: origins.length, urls: rows.length, no_url: noUrl, inserted,
  by_class: sorted(byClass), default_unknown_hosts: sorted(defaults), by_host: sorted(byHost),
}, null, 1))
