// scripts/csat/work-f/a2-review-input.mjs
//
// **작업 F · A-2 — 교정 새 판 가운데 major 묶음의 독립 검수 입력을 만든다(조회만 · 파일만).**
//
// 학평: 기존 독립 검수 드레인(`scripts/csat/review-drain.mjs`)의 청크 형식을 그대로 쓴다 —
//   `rchunk-*.json` = { created_at, items: [{ analysis_id, item_id, version, need: [페르소나] }] }.
//   검수자는 이 목록의 analysis_id 로 `start → solve → reveal → submit` 을 부른다(블라인드 순서는 DB 가 강제한다).
//   review-drain export 를 그대로 돌리지 않은 이유: export 는 학평 **모든** 미발행 분석을 집는다(작업 F 새 판 186 전부 + 다른 대기 판).
//   이번 범위는 major 묶음만이다.
//   같은 지문을 쓰는 문항(장문 41~45 · 같은 회차의 세트)은 같은 청크에 넣는다 — 한 실행이 공유 지문을 먼저 공개하면
//   같은 지문 문항의 블라인드가 무효가 되기 때문이다(csat_review_run_check · assertExposureSafe).
// 평가원: 독립 검수 드레인이 없다(review-drain 은 학평만). 대상 문항 · 분석 id 목록만 낸다.
//
// 실행(저장소 루트): node scripts/csat/work-f/a2-review-input.mjs --now <ISO> [--size 8] [--out D:/workspace/projects/_workspace-materials/work-f-data/research/a2/review-input]
//   --source <값>  다른 묶음(예: a4-fill-20261117)의 in_review 행 **전부**를 대상으로 한다(그때는 major 거르기 없음)

import fs from 'node:fs'
import path from 'node:path'
import { createScriptClient } from '../../lib/supabase-client.mjs'

const argv = process.argv.slice(2)
const arg = (n, d = null) => {
  const i = argv.indexOf(`--${n}`)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}
const NOW = arg('now')
if (!NOW || Number.isNaN(Date.parse(NOW))) throw new Error('--now <ISO 시각> 이 필요하다')
const SIZE = Number(arg('size', '8'))
const OUT = path.resolve(arg('out', 'D:/workspace/projects/_workspace-materials/work-f-data/research/a2/review-input'))
const REPORT = 'D:/workspace/projects/_workspace-materials/work-f-data/research/a2/new-version/build-report.json'
const PERSONAS = ['setter', 'analyst', 'tutor']

for (const line of fs.existsSync('apps/web/.env.local') ? fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/) : []) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createScriptClient({ quiet: true })

const SOURCE = arg('source', 'a2-fix-20261117')
const rows = []
let major
if (SOURCE === 'a2-fix-20261117') {
  const report = JSON.parse(fs.readFileSync(REPORT, 'utf8'))
  major = report.items.filter((i) => i.tags.some((t) => t.startsWith('major:')))
} else {
  const { data, error } = await db.from('csat_item_analyses').select('item_id').eq('source', SOURCE).eq('status', 'in_review').order('item_id').limit(1000)
  if (error) throw new Error(error.message)
  if (data.length >= 1000) throw new Error('대상이 1000행에 닿았다')
  major = data.map((r) => ({ item_id: r.item_id, tags: [SOURCE] }))
}
const ids = major.map((i) => i.item_id)
for (let i = 0; i < ids.length; i += 50) {
  const { data, error } = await db.from('csat_item_analyses').select('id,item_id,version,status,analyst_run').eq('source', SOURCE).in('item_id', ids.slice(i, i + 50)).limit(200)
  if (error) throw new Error(error.message)
  rows.push(...data)
}
const items = []
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db.from('csat_items').select('id,exam_id,no,type_id').in('id', ids.slice(i, i + 100)).limit(200)
  if (error) throw new Error(error.message)
  items.push(...data)
}
const itemOf = new Map(items.map((x) => [x.id, x]))
const missing = ids.filter((id) => !rows.some((r) => r.item_id === id && r.status === 'in_review'))
if (missing.length) throw new Error(`새 판(in_review) 행이 없는 문항: ${missing.join(', ')}`)

const entry = (id) => {
  const r = rows.find((x) => x.item_id === id)
  const m = major.find((x) => x.item_id === id)
  return { analysis_id: r.id, item_id: id, version: r.version, need: PERSONAS, fixed: m.tags }
}
// 같은 지문 묶음 키 — 장문(41~45)은 회차 단위 세트, 나머지는 문항 하나
const groupKey = (id) => {
  const it = itemOf.get(id)
  return it && it.no >= 41 ? `${it.exam_id}#set41-45` : id
}
const hak = ids.filter((id) => id.startsWith('H')).sort()
const groups = new Map()
for (const id of hak) {
  const k = groupKey(id)
  if (!groups.has(k)) groups.set(k, [])
  groups.get(k).push(id)
}
fs.mkdirSync(OUT, { recursive: true })
for (const f of fs.readdirSync(OUT).filter((x) => x.startsWith('rchunk-'))) fs.rmSync(path.join(OUT, f))
const stamp = NOW.replace(/[-:]/g, '').slice(0, 13)
const chunks = []
let cur = []
const flush = () => {
  if (!cur.length) return
  const name = `rchunk-${SOURCE === 'a2-fix-20261117' ? 'a2fix' : SOURCE.replace(/[^a-z0-9]+/gi, '')}-${stamp}-${String(chunks.length + 1).padStart(3, '0')}.json`
  fs.writeFileSync(path.join(OUT, name), JSON.stringify({ created_at: NOW, source: SOURCE === 'a2-fix-20261117' ? 'a2-fix-20261117 major' : SOURCE, items: cur.map(entry) }, null, 1))
  chunks.push({ file: name, items: cur.slice() })
  cur = []
}
for (const [, g] of [...groups.entries()].sort()) {
  if (cur.length && cur.length + g.length > SIZE) flush()
  cur.push(...g)
}
flush()
const kice = ids.filter((id) => !id.startsWith('H')).sort().map(entry)
fs.writeFileSync(path.join(OUT, 'kice-major.json'), JSON.stringify({ created_at: NOW, note: '평가원 — 독립 검수 드레인 없음(review-drain 은 학평만). 대상 목록', items: kice }, null, 1))
fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ created_at: NOW, hakpyeong: { items: hak.length, chunks }, kice: { items: kice.length }, reviews_needed: (hak.length + kice.length) * 3 }, null, 1))
console.log(`학평 ${hak.length}문항 → ${chunks.length}청크 · 평가원 ${kice.length}문항 · 필요한 검수 ${(hak.length + kice.length) * 3}건 → ${OUT}`)
