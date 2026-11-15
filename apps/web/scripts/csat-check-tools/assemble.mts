// apps/web/scripts/csat-check-tools/assemble.mts
//
// **「짧은 확인」 재료를 검수 결과로 조립해 적재 입력 파일 하나로 낸다 — DB 를 쓰지 않는다(파일만).**
//
//   npx tsx scripts/csat-check-tools/assemble.mts --pilot <_s/check-tools/pilot 폴더> --cells <칸 표 JSON | db> --out <materials.json> [--speed-order id,id,id,id]
//       --cells db: 칸별 문장 미니 문항을 개발 DB 에서 읽는다(읽기만 — 열림 · 3명 통과 · 지금 발행 판본 · 평가원). 읽은 표는 <out>.cells.json 으로도 남긴다
//
// 통과 = 서로 다른 검수자 3명이 항목을 모두 참으로 본 것(3명 모두). 통과하지 못한 것은 싣지 않는다.
//   · 어휘: 1벌은 이미 낸 36문항 그대로. 2 · 3벌은 그 뒤 후보(2벌 후보 → 3벌 후보 → 1벌의 남은 통과분 → 보충 후보 순)의 통과분에서
//     층마다 필요한 수(6 · 8 · 8 · 5 · 4 · 5)를 차례로 채운다. 세 벌 사이에 낱말군이 겹치지 않는다(조립 뒤 검사 — 겹치면 멈춘다).
//   · 읽기 속도: 통과한 지문을 둘씩 묶는다(1벌 · 다시 하기용 2벌).
//   · 문장: 칸마다 통과한 문장 미니 문항 6~8개(probe_id 만 — 영어 문장 · 정답은 싣지 않는다).
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

import { CHECK_MATERIAL_REV, VOCAB_STRATA } from '../../src/lib/csat/check-tools/compute'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'

const pilot = path.resolve(arg('pilot') ?? '')
const outFile = path.resolve(arg('out') ?? '')
if (!arg('pilot') || !arg('out') || !arg('cells')) throw new Error('--pilot · --cells · --out 이 필요하다')
const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(pilot, f), 'utf8')) as T
const MODELS = ['claude-opus', 'claude-sonnet', 'claude-haiku']
const NEED: Record<string, number> = { c1k: 6, b2k: 8, b3k: 8, b4k: 5, b5k: 4, b6_10k: 5 }

type Cand = { id: string; stratum: string; word: string; family: string; pos: string; options: string[]; answer: number }
type Verdict = Record<string, unknown> & { id: string }
/** 세 검수자가 keys 를 모두 참으로 본 id 들 */
function passers(files: string[], keys: string[]): Set<string> {
  const rv = files.map((f) => new Map(read<Verdict[]>(f).map((o) => [o.id, o])))
  const ids = [...rv[0].keys()]
  return new Set(ids.filter((id) => rv.every((m) => { const o = m.get(id); return o != null && keys.every((k) => o[k] === true) })))
}
const VK = ['unique', 'accurate', 'no_giveaway']
const review = (round: string) => ({ method: 'per_item_3', reviewer: 'ai', models: MODELS, votes: 3, pass: true, round })

// ── 어휘 ────────────────────────────────────────────────────
const set1 = read<{ items: Cand[] }>('vocab-set.pilot-1.json').items
const c1 = read<{ items: Cand[] }>('vocab-candidates.json').items
const c2 = read<{ items: Cand[] }>('vocab-candidates.set2.json').items
const c3 = read<{ items: Cand[] }>('vocab-candidates.set3.json').items
const cs = read<{ items: Cand[] }>('vocab-candidates.supp.json').items
const p1 = passers(['review.a.json', 'review.b.json', 'review.c.json'], VK)
const p23 = passers(['review.s10.a.json', 'review.s10.b.json', 'review.s10.c.json'], VK)
const ps = passers(['review.supp.a.json', 'review.supp.b.json', 'review.supp.c.json'], VK)
const used1 = new Set(set1.map((i) => i.id))
type Pooled = Cand & { round: string }
const pool: Pooled[] = [
  ...c2.filter((i) => p23.has(i.id)).map((i) => ({ ...i, round: 's10' })),
  ...c3.filter((i) => p23.has(i.id)).map((i) => ({ ...i, round: 's10' })),
  ...c1.filter((i) => p1.has(i.id) && !used1.has(i.id)).map((i) => ({ ...i, round: 's9' })),
  ...cs.filter((i) => ps.has(i.id)).map((i) => ({ ...i, round: 's10-supp' })),
]
const vocabSets: { set_id: string; items: Pooled[] }[] = [{ set_id: 'vocab-set-1', items: set1.map((i) => ({ ...i, round: 's9' })) }, { set_id: 'vocab-set-2', items: [] }, { set_id: 'vocab-set-3', items: [] }]
const short: Record<string, number> = {}
for (const s of VOCAB_STRATA) {
  const avail = pool.filter((i) => i.stratum === s.id)
  // 두 벌에 번갈아 나눠 준다(한 벌에 한 후보 묶음의 낱말만 몰리지 않게)
  for (let k = 0; k < NEED[s.id] * 2; k++) {
    const it = avail[k]
    if (!it) { short[`${vocabSets[1 + (k % 2)].set_id}:${s.id}`] = (short[`${vocabSets[1 + (k % 2)].set_id}:${s.id}`] ?? 0) + 1; continue }
    vocabSets[1 + (k % 2)].items.push(it)
  }
}
const fams = vocabSets.flatMap((v) => v.items.map((i) => i.family))
if (new Set(fams).size !== fams.length) throw new Error('어휘 벌 사이에 낱말군이 겹친다')

// ── 읽기 속도 ───────────────────────────────────────────────
type Passage = { id: string; passage_en: string; statements: { text_ko: string; in_text: boolean }[] }
const passages = read<Passage[]>('reading-passages.v2.draft.json')
const pp = passers(['review.s10.a.json', 'review.s10.b.json', 'review.s10.c.json'], ['english_ok', 'labels_ok', 'needs_text'])
// 진술의 순서를 지문마다 섞는다(글쓴이가 낸 순서는 거의 모두 「나옴 · 안 나옴 · 나옴 · 안 나옴」 이라 순서만으로 맞힌다 — 2026-11-15 실측 5개 중 4개).
// 같은 입력이면 늘 같은 순서(지문 id + 진술 글의 해시 순).
const shuffled = (p: Passage): Passage => ({ ...p, statements: p.statements.slice().sort((a, b) => createHash('sha256').update(`${p.id}|${a.text_ko}`).digest('hex').localeCompare(createHash('sha256').update(`${p.id}|${b.text_ko}`).digest('hex'))) })
const passed = passages.filter((p) => pp.has(p.id)).map(shuffled)
const words = (s: string) => (s.match(/[A-Za-z]+(?:['’][A-Za-z]+)?/g) ?? []).length
// 낱말 수준이 평가원 중앙에 가까운 둘을 1벌로(재 본 값은 FEASIBILITY 에) — 순서는 --speed-order 로 정한다
const order = (arg('speed-order') ?? passed.map((p) => p.id).join(',')).split(',')
const ordered = order.map((id) => passed.find((p) => p.id === id)).filter((p): p is Passage => p != null)
const speedSets = [0, 1].map((k) => ({ set_id: `speed-set-${k + 1}`, items: ordered.slice(k * 2, k * 2 + 2) })).filter((s) => s.items.length === 2)

// ── 문장 ────────────────────────────────────────────────────
// cells: { "<칸>": ["<probe_id>", …] } — 열림 · 3명 통과 · 지금 판본인 평가원 문장 미니 문항(DB 조회 결과를 파일로 받는다)
async function cellsFromDb(): Promise<Record<string, string[]>> {
  const db = await serviceDb()
  const page = async <T,>(table: string, cols: string, f: (q: any) => any): Promise<T[]> => { // eslint-disable-line @typescript-eslint/no-explicit-any -- supabase 질의 빌더의 제네릭이 표마다 다르다
    const out: T[] = []
    for (let from = 0; ; from += 1000) { const { data, error } = await f(db.from(table).select(cols)).range(from, from + 999); if (error) throw new Error(`${table}: ${error.message}`); out.push(...((data ?? []) as T[])); if (!data || data.length < 1000) break }
    return out
  }
  const probes = await page<{ probe_id: string; item_id: string; analysis_version: number; review: { votes?: number } }>('csat_cause_probe', 'probe_id,item_id,analysis_version,review', (q) => q.eq('kind', 'sentence').eq('state', 'open').order('probe_id'))
  const kice = probes.filter((p) => !p.item_id.startsWith('H') && p.review?.votes === 3)
  const ids = [...new Set(kice.map((p) => p.item_id))]
  const cur = new Map<string, number>()
  const cellOf = new Map<string, string>()
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100)
    for (const a of await page<{ item_id: string; version: number }>('csat_item_analyses', 'item_id,version', (q) => q.eq('status', 'published').in('item_id', part).order('item_id'))) cur.set(a.item_id, Math.max(cur.get(a.item_id) ?? 0, a.version))
    for (const m of await page<{ item_id: string; primary_task: string; level: number | null }>('csat_skeleton_item_map', 'item_id,primary_task,level', (q) => q.eq('section', 'reading').in('item_id', part).order('item_id'))) if (m.level != null) cellOf.set(m.item_id, `${m.primary_task === 'E3' ? 'E2' : m.primary_task}-L${m.level}`)
  }
  const out: Record<string, string[]> = {}
  // 최근 회차부터(문항 id 내림차순)
  for (const p of kice.filter((x) => x.analysis_version === cur.get(x.item_id) && cellOf.has(x.item_id)).sort((a, b) => b.item_id.localeCompare(a.item_id))) (out[cellOf.get(p.item_id)!] ??= []).push(p.probe_id)
  return out
}
const cells = arg('cells') === 'db' ? await cellsFromDb() : (JSON.parse(fs.readFileSync(path.resolve(arg('cells')!), 'utf8')) as Record<string, string[]>)
if (arg('cells') === 'db') writeJson(outFile.replace(/\.json$/, '.cells.json'), cells)
const sentenceSets = Object.entries(cells).filter(([, ids]) => ids.length >= 6).sort(([a], [b]) => a.localeCompare(b)).map(([cell, ids]) => ({ set_id: `sentence-${cell}-1`, cell, probe_ids: ids.slice(0, 8) }))

// ── 적재 입력 ───────────────────────────────────────────────
const rows: Record<string, unknown>[] = []
for (const v of vocabSets) v.items.forEach((i, k) => rows.push({
  material_id: i.id, tool: 'vocab_check', set_id: v.set_id, material_rev: CHECK_MATERIAL_REV, seq: k + 1, stratum: i.stratum, cell: null,
  content: { word: i.word, pos: i.pos, options: i.options }, answer: { answer: i.answer }, state: 'open', gen: 'auto', review: review(i.round), batch: 's10-check-materials',
}))
for (const s of speedSets) s.items.forEach((p, k) => rows.push({
  material_id: `rs|${p.id}`, tool: 'speed_check', set_id: s.set_id, material_rev: CHECK_MATERIAL_REV, seq: k + 1, stratum: null, cell: null,
  content: { passage_en: p.passage_en, word_count: words(p.passage_en), statements: p.statements.map((x) => x.text_ko) }, answer: { in_text: p.statements.map((x) => x.in_text) },
  state: 'open', gen: 'authored', review: review('s10'), batch: 's10-check-materials',
}))
for (const s of sentenceSets) s.probe_ids.forEach((id, k) => rows.push({
  material_id: `sb|${s.set_id}|${id}`, tool: 'sentence_check', set_id: s.set_id, material_rev: CHECK_MATERIAL_REV, seq: k + 1, stratum: null, cell: s.cell,
  content: { probe_id: id }, answer: null, state: 'open', gen: 'ref', review: review('probe'), batch: 's10-check-materials',
}))
const summary = {
  vocab: Object.fromEntries(vocabSets.map((v) => [v.set_id, Object.fromEntries(VOCAB_STRATA.map((s) => [s.id, v.items.filter((i) => i.stratum === s.id).length]))])),
  vocab_short: short, vocab_pool: Object.fromEntries(VOCAB_STRATA.map((s) => [s.id, pool.filter((i) => i.stratum === s.id).length])),
  vocab_overlap: 0,
  speed: speedSets.map((s) => ({ set_id: s.set_id, passages: s.items.map((p) => p.id), in_text_order: s.items.map((p) => p.statements.map((x) => (x.in_text ? 'T' : 'F')).join('')) })), speed_passed: passed.map((p) => p.id),
  sentence: sentenceSets.map((s) => ({ set_id: s.set_id, n: s.probe_ids.length })),
  rows: rows.length,
}
writeJson(outFile, { material_rev: CHECK_MATERIAL_REV, summary, rows })
console.log(JSON.stringify(summary))
