// scripts/csat/work-f/f-book-sample.mjs
//
// **작업 F · 학습자 눈 점검 — 열린 교재를 학습자로 풀어 보기 위한 표본 내보내기(조회만 · DB 쓰기 없음).**
//   node scripts/csat/work-f/f-book-sample.mjs [--out D:/workspace/projects/_workspace-materials/work-f-data/f2/books] [--products ba67b29b,e2945866]
// 그 순간 state='open' 인 품목을 고정(snapshot.json)하고, 권마다 각 단원 첫 꼭지(= 꼭지 2개 · 문항 4)를
//   <pid8>/questions.md — 학습자가 화면에서 보는 것만(지문 · 발문 · 선지 · 밑줄 · 요약문 틀). 정답 · 해설 없음
//   <pid8>/key.json      — 정답 · 근거 · 해설(풀이를 적은 뒤에만 연다)
//   <pid8>/titles.json   — 그 권 16문항의 글 제목 · 글 첫 120자(한 권 안 소재 겹침 보기)
// 로 나눠 쓴다. 교재 문항은 자체 작성 · 원장 글이다(기출 지문 아님 — 기출 표는 읽지 않는다).
import fs from 'node:fs'
import path from 'node:path'
import { createScriptClient } from '../../lib/supabase-client.mjs'

const argv = process.argv.slice(2)
const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null }
const OUT = path.resolve(opt('--out') ?? 'D:/workspace/projects/_workspace-materials/work-f-data/f2/books')
const ONLY = opt('--products') ? new Set(opt('--products').split(',')) : null

function loadEnv(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv('apps/web/.env.local')
const db = createScriptClient({ quiet: true })

const must = (r, label) => { if (r.error) throw new Error(`${label}: ${r.error.message}`); return r.data ?? [] }
const asText = (v) => (v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v))

const products = must(await db.from('bank_product').select('id, basis, map_task, item_types, title, state, edition, revision, opened_at').eq('state', 'open').order('opened_at').limit(500), '품목')
if (products.length >= 500) throw new Error('품목이 500 이상 — 상한에 닿음')
fs.mkdirSync(OUT, { recursive: true })
const takenAt = new Date().toISOString()
fs.writeFileSync(path.join(OUT, 'snapshot.json'), JSON.stringify({ takenAt, open: products.map((p) => ({ pid8: p.id.slice(0, 8), ...p })) }, null, 2))

let wrote = 0
for (const p of products) {
  const pid8 = p.id.slice(0, 8)
  if (ONLY && !ONLY.has(pid8)) continue
  const units = must(await db.from('bank_unit').select('id, no, item_type').eq('product_id', p.id).order('no').limit(50), '단원')
  const lessons = must(await db.from('bank_lesson').select('id, unit_id, no').in('unit_id', units.map((u) => u.id)).order('no').limit(200), '꼭지')
  const links = must(await db.from('bank_lesson_item').select('lesson_id, pos, item_id').in('lesson_id', lessons.map((l) => l.id)).order('pos').limit(500), '꼭지 문항')
  const items = must(await db.from('csat_dcp_items').select('id, type, ref_id, payload, answer_key, v_level').in('id', links.map((x) => x.item_id)).limit(500), '문항')
  const byId = new Map(items.map((i) => [i.id, i]))
  const arts = must(await db.from('library_articles').select('id, title').in('id', [...new Set(items.map((i) => i.ref_id))]).limit(500), '글')
  const titleOf = new Map(arts.map((a) => [a.id, a.title]))
  const unitNo = new Map(units.map((u) => [u.id, u.no]))
  const sorted = [...lessons].sort((a, b) => unitNo.get(a.unit_id) - unitNo.get(b.unit_id) || a.no - b.no)
  // 표본 = 각 단원의 첫 꼭지
  const sample = units.map((u) => sorted.find((l) => l.unit_id === u.id)).filter(Boolean)
  const dir = path.join(OUT, pid8)
  fs.mkdirSync(dir, { recursive: true })
  const q = [`# ${pid8} · ${p.title}`, `기준 ${p.basis} · 칸 ${p.map_task} · 유형 ${p.item_types.join(' · ')} · 판 ${p.edition}.${p.revision} · 열림 ${p.opened_at}`, `표본: 각 단원 첫 꼭지(${sample.length}꼭지). 정답 · 해설은 key.json — 풀이를 적은 뒤에만 연다.`, '']
  const key = []
  for (const l of sample) {
    q.push(`## 단원 ${unitNo.get(l.unit_id)} · 꼭지 ${l.no}  (lesson ${l.id})`, '')
    for (const ln of links.filter((x) => x.lesson_id === l.id).sort((a, b) => a.pos - b.pos)) {
      const it = byId.get(ln.item_id)
      if (!it) { q.push(`(문항 ${ln.item_id} 을 찾지 못함)`, ''); continue }
      const pl = it.payload ?? {}
      q.push(`### 문항 ${ln.pos} · ${it.type} · item ${it.id}`, `글 제목: ${titleOf.get(it.ref_id) ?? '(없음)'}`, '')
      for (const [k, v] of Object.entries(pl)) {
        if (k === 'choices' && Array.isArray(v)) { q.push('**choices**', ...v.map((c, i) => `${i + 1}. ${asText(c)}`), '') } else { q.push(`**${k}**`, asText(v), '') }
      }
      key.push({ lesson: l.id, unit: unitNo.get(l.unit_id), lessonNo: l.no, pos: ln.pos, item: it.id, type: it.type, answer_key: it.answer_key })
    }
  }
  fs.writeFileSync(path.join(dir, 'questions.md'), q.join('\n'))
  fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(key, null, 2))
  const titles = links.map((ln) => { const it = byId.get(ln.item_id); return it ? { lesson: ln.lesson_id, pos: ln.pos, type: it.type, title: titleOf.get(it.ref_id) ?? null, head: asText(it.payload?.passage).slice(0, 120) } : null }).filter(Boolean)
  fs.writeFileSync(path.join(dir, 'titles.json'), JSON.stringify(titles, null, 2))
  wrote++
}
console.log(`열린 품목 ${products.length} · 내보낸 권 ${wrote} · ${OUT} · 고정 시각 ${takenAt}`)
