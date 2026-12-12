// scripts/csat/method/m5/chunk-leak.mjs
// production 빌드 산출물 정적 분석 — 문항 화면(/csat/item/[slug])의 페이지 진입 청크(app-build-manifest)에
// 원장 오답 자료(갈래 이름 · 오답 물음 · 통념 · 한 줄)가 몇 개 실렸는지 센다. 동적 import 청크는 따로 센다.
// 사용: node scripts/csat/method/m5/chunk-leak.mjs apps/web/.next   (production 빌드 뒤 · 파일만 읽는다)
import fs from 'node:fs'
import path from 'node:path'

const dist = path.resolve(process.argv[2])
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../..')
const criteria = JSON.parse(fs.readFileSync(path.join(root, 'apps/web/src/lib/csat/method/ledger/criteria.json'), 'utf8'))
const probes = { group: new Set(), ask: new Set(), myth: new Set(), line: new Set() }
for (const lt of Object.values(criteria.types)) {
  for (const q of lt.lure_questions ?? []) {
    if (q.group && q.group.length >= 4) probes.group.add(q.group)
    if (q.ask) probes.ask.add(q.ask)
  }
  for (const m of lt.myths ?? []) if (m.myth) probes.myth.add(m.myth)
  const tk = lt.takeaway ?? {}
  for (const x of [tk.line, tk.but, tk.ask]) if (x) probes.line.add(x)
}
// JS 문자열 안에서는 비ASCII 가 \uXXXX 로 이스케이프될 수 있다 — 두 형태를 모두 본다.
const esc = (s) => s.replace(/[\u0080-￿]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
const count = (body) => {
  const out = {}
  for (const [k, set] of Object.entries(probes)) out[k] = [...set].filter((x) => body.includes(x) || body.includes(esc(x))).length
  return out
}
const abm = JSON.parse(fs.readFileSync(path.join(dist, 'app-build-manifest.json'), 'utf8')).pages
const key = Object.keys(abm).find((k) => k === '/(app)/csat/item/[slug]/page')
const entry = abm[key]
const total = { group: 0, ask: 0, myth: 0, line: 0 }
const hits = []
for (const f of entry) {
  if (!f.endsWith('.js')) continue
  const c = count(fs.readFileSync(path.join(dist, f), 'utf8'))
  if (Object.values(c).some(Boolean)) hits.push({ f, ...c })
  for (const k of Object.keys(total)) total[k] += c[k]
}
// 전체 청크 중 원장 자료가 실린 청크(동적 조각 포함)
const chunkDir = path.join(dist, 'static/chunks')
const all = []
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) all.push(p) } }
walk(chunkDir)
const ledgerChunks = all.map((p) => ({ f: path.relative(dist, p).replace(/\\/g, '/'), ...count(fs.readFileSync(p, 'utf8')) })).filter((c) => c.group + c.ask + c.myth + c.line > 0)
const inEntry = new Set(entry)
console.log(JSON.stringify({ probes: Object.fromEntries(Object.entries(probes).map(([k, s]) => [k, s.size])), entryFiles: entry.length, entryTotal: total, entryHits: hits, ledgerChunks: ledgerChunks.map((c) => ({ ...c, inItemEntry: inEntry.has(c.f) })) }, null, 1))
