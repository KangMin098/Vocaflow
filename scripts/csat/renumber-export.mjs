// scripts/csat/renumber-export.mjs
//
// **분석 글의 문장 번호를 화면(골격) 번호에 맞추는 드레인 — 1단계(export).** (트랙 A · A8 가 · 2026-11-14)
//
// 왜: 분석이 말하는 「N번 문장」 은 분석자가 문제지에서 센 번호이고, 학습자 화면의 문장 번호(판단 칸의 막대 · 「자리 · N번째 문장」 ·
//     원문 표시)는 DB 지문을 `splitSentences` 로 나눈 **골격 번호**다. 인사말 · 안내문 항목 · (A)(B)(C) 덩이에서 둘이 갈린다
//     (2026-11-14 전수 측정: 평가원 802문항 중 105문항에서 정답 근거 번호가 겹치지 않는다).
// 무엇을: 대상 문항마다 ① 골격 번호가 붙은 문장 목록 ② 지금 발행 판본의 분석(글 · 번호 칸)을 한 파일로 뽑는다.
//         에이전트가 **번호만** 골격 번호로 바꿔 `*.out.json` 을 쓰고, `renumber-validate.mjs` 가 「번호 말고는 한 글자도 안 바뀌었나」 를 검사한다.
//
// 3단: 이 스크립트 → 에이전트(`_PROMPT.md`) → `renumber-validate.mjs` → `renumber-import.mjs --commit`(새 판본을 in_review 로 **추가** — 발행은 하지 않는다)
//
// ⚠️ 입력 파일에는 **평가원 지문 글자**가 들어간다. 그래서 작업 폴더는 저장소 밖이다(`--work <폴더>` 필수 · 저장소 안이면 거부).
//    산출물(`*.out.json`)과 로그에는 지문을 싣지 않는다 — 분석 글과 번호뿐이다.
// 재실행 안전: 같은 폴더에 `<id>.out.json` 이 이미 있는 문항은 건너뛴다(건너뛴 수를 출력).
//
//   npx tsx scripts/csat/renumber-export.mjs --work D:/tmp/renumber --ids 2023#18,2017#32
//   npx tsx scripts/csat/renumber-export.mjs --work D:/tmp/renumber --drift --limit 10   (어긋난 문항을 재서 앞에서부터)

import fs from 'node:fs'
import path from 'node:path'

import { splitSentences } from '../../apps/web/src/lib/csat/passage-skeleton.ts'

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
const arg = (name, fallback = null) => {
  const i = process.argv.indexOf(`--${name}`)
  return i < 0 ? fallback : process.argv[i + 1]
}
const WORK = arg('work')
if (!WORK) throw new Error('--work <저장소 밖 폴더> 가 필요하다(입력에 지문 글자가 들어간다)')
const work = path.resolve(WORK)
const rel = path.relative(process.cwd(), work)
// 다른 드라이브면 relative 가 절대 경로로 돌아온다 — 그것도 저장소 밖이다
if (!rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error('작업 폴더가 저장소 안이다 — 지문 글자를 저장소에 두지 않는다')
fs.mkdirSync(work, { recursive: true })
const LIMIT = Number(arg('limit', '0')) || Infinity

const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

/** 글 속의 문장 번호 언급 — validate 와 같은 식이어야 한다(`renumber-lib.mjs`) */
const { MENTION, CONTENT_FIELDS } = await import('./renumber-lib.mjs')

let ids = (arg('ids', '') || '').split(',').map((x) => x.trim()).filter(Boolean)
if (process.argv.includes('--drift')) {
  // 어긋난 문항 = 정답 근거 번호(sentence_index)가 골격의 정답 자리와 겹치지 않는 평가원 문항 가운데 글에 번호 언급이 있는 것
  const dir = path.resolve('apps/web/src/lib/csat/skeleton-data')
  const placed = new Map()
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json') && !x.startsWith('H'))) {
    for (const it of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).items ?? []) {
      placed.set(it.id, (it.anchors ?? []).find((a) => a.id === 'answer')?.sentences?.map((x) => x + 1) ?? [])
    }
  }
  const rows = []
  let cursor = null
  for (;;) {
    let q = db.from('csat_item_analyses').select(`id, item_id, version, ${CONTENT_FIELDS.join(', ')}`).eq('status', 'published')
    if (cursor != null) q = q.gt('id', cursor)
    const { data, error } = await q.order('id', { ascending: true }).limit(1000)
    if (error) throw new Error(error.message)
    rows.push(...data)
    if (data.length < 1000) break
    cursor = data[data.length - 1].id
  }
  const latest = new Map()
  for (const r of rows) if (placed.has(r.item_id) && (!latest.has(r.item_id) || latest.get(r.item_id).version < r.version)) latest.set(r.item_id, r)
  const drift = []
  let noMention = 0
  for (const [id, r] of latest) {
    const raw = r.answer_locus?.sentence_index
    const idx = (Array.isArray(raw) ? raw : raw == null ? [] : [raw]).filter(Number.isInteger)
    const p = placed.get(id)
    if (!idx.length || !p.length || p.some((x) => idx.includes(x))) continue
    const mentions = [...JSON.stringify(Object.fromEntries(CONTENT_FIELDS.map((k) => [k, r[k]]))).matchAll(MENTION)].length
    if (!mentions) { noMention++; continue }
    drift.push({ id, mentions })
  }
  drift.sort((a, b) => a.id.localeCompare(b.id))
  console.log(`어긋난 문항 ${drift.length + noMention} — 글에 번호 언급 있음 ${drift.length} · 없음 ${noMention}(번호 칸만 다르다)`)
  ids = drift.map((d) => d.id)
}
if (!ids.length) throw new Error('--ids 또는 --drift 가 필요하다')

let written = 0
let skipped = 0
for (const id of ids) {
  if (written >= LIMIT) break
  const base = path.join(work, id.replace('#', '-'))
  if (fs.existsSync(`${base}.out.json`)) { skipped++; continue }
  const { data: it, error: e1 } = await db.from('csat_items').select('passage, type_id').eq('id', id).single()
  if (e1) throw new Error(`${id}: ${e1.message}`)
  const { data: an, error: e2 } = await db.from('csat_item_analyses').select(`id, version, ${CONTENT_FIELDS.join(', ')}`).eq('item_id', id).eq('status', 'published').order('version', { ascending: false }).limit(1)
  if (e2 || !an?.[0]) throw new Error(`${id}: 발행 판본이 없다`)
  const passage = typeof it.passage === 'string' ? it.passage : JSON.stringify(it.passage ?? '')
  const sentences = splitSentences(passage).map((b, i) => ({ n: i + 1, text: passage.slice(b.start, b.end) }))
  const a = an[0]
  fs.writeFileSync(`${base}.json`, JSON.stringify({
    id,
    type_id: it.type_id,
    base: { analysis_id: a.id, version: a.version },
    sentences,
    analysis: Object.fromEntries(CONTENT_FIELDS.map((k) => [k, a[k]])),
  }, null, 2))
  written++
}
console.log(`뽑음 ${written} · 건너뜀(이미 out 있음) ${skipped} · 대상 ${ids.length} → ${work}`)
