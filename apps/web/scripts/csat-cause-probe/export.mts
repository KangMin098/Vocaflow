// apps/web/scripts/csat-cause-probe/export.mts
//
// **원인 확인 미니 문항 · 힌트(S4 P) — 전 문항 생성 범위(E1)와 검수 표본 내보내기.** 읽기 전용(DB 에 쓰지 않는다).
// 생성 규칙은 `src/lib/csat/cause-probe/build.ts`(순수 함수) 하나다 — 여기서는 자료를 읽어 그 함수에 넣을 뿐이다.
//
//   npx tsx scripts/csat-cause-probe/export.mts --out <_s/cause-evidence 폴더> [--minis 300] [--hints 100] [--seed ce1]
//
// 출력
//   e1-coverage.json           — 발행 문항 전체에서 종류별 생성 가능 수 · 유형별 수 · 못 만드는 사유별 수
//   work/ready-minis.json      — 자료만으로 끝난 표본 미니 문항(낱말 · 근거)
//   work/author-NN.json        — 글을 써야 하는 표본(문장 · 대조 미니 문항, 힌트 ②~⑤ 중 빈 단계) + 문항 맥락
//   work/sample-index.json     — 표본 목록(문항 · 종류)
// 표본: 미니 문항은 종류마다 같은 수(문항이 겹치지 않게 · 유형을 돌아가며), 힌트는 유형을 돌아가며.
// ⚠️ work/ 에는 기출 지문 · 선지 원문이 실린다 — 저장소 밖(공유 폴더)에만 둔다.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'
import { buildProbeSet, type ProbeKind, type ProbeSet, type ProbeSource } from '../../src/lib/csat/cause-probe/build'

if (!arg('out')) throw new Error('--out 이 필요하다')
const out = path.resolve(arg('out')!)
const N_MINI = Number(arg('minis', '300'))
const N_HINT = Number(arg('hints', '100'))
const seed = arg('seed', 'ce1')!
const h = (s: string) => createHash('md5').update(seed + s).digest('hex')
const db = await serviceDb()

async function all<T>(table: string, select: string, order: string[], eq?: [string, string]): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += 1000) {
    let q = db.from(table).select(select)
    if (eq) q = q.eq(eq[0], eq[1])
    for (const o of order) q = q.order(o)
    const { data, error } = await q.range(from, from + 999)
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...((data ?? []) as T[]))
    if (!data || data.length < 1000) break
  }
  return rows
}

type Ana = { item_id: string; version: number; required_vocab: string[] | null; answer_locus: { sentence_index?: number[]; reasoning?: string } | null; choice_analysis: { n?: number; verdict?: string; why_tempting?: string; how_to_reject?: string }[] | null; units_version: number | null }
type Item = { id: string; type_id: string | null; stem: string | null; passage: string | null; choices: unknown[] | null; answer: number | null }
type Unit = { item_id: string; units_version: number; units: { n: number; kind: string; text: string }[] }

const anas = (await all<Ana>('csat_item_analyses', 'item_id,version,required_vocab,answer_locus,choice_analysis,units_version', ['item_id', 'version'], ['status', 'published']))
const latest = new Map<string, Ana>()
for (const a of anas) latest.set(a.item_id, a) // version 오름차순 — 마지막이 최신 발행 판본
const items = new Map((await all<Item>('csat_items', 'id,type_id,stem,passage,choices,answer', ['id'])).map((i) => [i.id, i]))
const unitsBy = new Map<string, Unit[]>()
for (const u of await all<Unit>('csat_item_units', 'item_id,units_version,units', ['item_id', 'units_version'])) unitsBy.set(u.item_id, [...(unitsBy.get(u.item_id) ?? []), u])

// 사전 뜻 — 필수 낱말(과 간단한 굴절 후보)만 읽는다
const want = new Set<string>()
const forms = (w: string) => { const x = w.toLowerCase().trim(); return [x, x.replace(/ies$/, 'y'), x.replace(/es$/, ''), x.replace(/s$/, ''), x.replace(/ed$/, ''), x.replace(/d$/, ''), x.replace(/ing$/, ''), x.replace(/ing$/, 'e'), x.replace(/ly$/, '')] }
for (const a of latest.values()) for (const w of a.required_vocab ?? []) if (/^[A-Za-z][A-Za-z' -]*$/.test(w.trim()) && !/\s/.test(w.trim())) for (const f of forms(w)) want.add(f)
const dict = new Map<string, string>()
const wl = [...want]
for (let i = 0; i < wl.length; i += 300) {
  const { data, error } = await db.from('shared_dictionary').select('word,meaning_ko').in('word', wl.slice(i, i + 300))
  if (error) throw new Error(error.message)
  for (const r of data ?? []) if (r.meaning_ko && !dict.has((r.word as string).toLowerCase())) dict.set((r.word as string).toLowerCase(), String(r.meaning_ko).split(/[;,/]/)[0].trim())
}
const meaningOf = (w: string) => { for (const f of forms(w)) { const m = dict.get(f); if (m) return m } return null }
const pool = [...new Set(dict.values())].filter((m) => m.length >= 1 && m.length <= 20).sort()

const sets: (ProbeSet & { typeId: string | null })[] = []
for (const [id, a] of [...latest.entries()].sort(([x], [y]) => x.localeCompare(y))) {
  const it = items.get(id)
  if (!it || it.answer == null || !Array.isArray(it.choices)) continue
  const us = unitsBy.get(id) ?? []
  const u = us.find((x) => x.units_version === a.units_version) ?? us[us.length - 1]
  const sentences = u ? u.units.filter((x) => x.kind === 'sentence').sort((x, y) => x.n - y.n).map((x) => x.text) : []
  const mine = new Set((a.required_vocab ?? []).map((w) => meaningOf(w)).filter(Boolean))
  const others = Array.from({ length: 12 }, (_, k) => pool[parseInt(h(`${id}|${k}`).slice(0, 8), 16) % pool.length]).filter((m) => !mine.has(m))
  const src: ProbeSource = {
    itemId: id, typeId: it.type_id, sentences, choices: it.choices.map(String), answer: it.answer,
    requiredVocab: a.required_vocab ?? [],
    evidenceSentences: (a.answer_locus?.sentence_index ?? []).filter((n) => Number.isInteger(n)),
    evidenceReasoning: a.answer_locus?.reasoning ?? null,
    distractors: (a.choice_analysis ?? []).filter((c) => c?.n != null && c.verdict !== 'correct').map((c) => ({ n: c.n!, whyTempting: c.why_tempting ?? null, howToReject: c.how_to_reject ?? null })),
    meaningOf, otherMeanings: [...new Set(others)],
  }
  sets.push({ ...buildProbeSet(src), typeId: it.type_id })
}

// ── E1 생성 범위 ─────────────────────────────────────────────
const KINDS: ProbeKind[] = ['vocab', 'sentence', 'evidence', 'contrast']
const total = sets.length
const cov: Record<string, unknown> = { items: total, dictionary_words: dict.size }
for (const k of KINDS) {
  const made = sets.filter((s) => s.minis.some((m) => m.kind === k))
  const reasons: Record<string, number> = {}
  const byType: Record<string, { made: number; total: number }> = {}
  for (const s of sets) {
    const t = s.typeId ?? '?'
    const e = (byType[t] ??= { made: 0, total: 0 })
    e.total += 1
    if (s.minis.some((m) => m.kind === k)) e.made += 1
    const sk = s.skipped.find((x) => x.kind === k)
    if (sk) reasons[sk.reason] = (reasons[sk.reason] ?? 0) + 1
  }
  cov[k] = { made: made.length, share: Number((made.length / total).toFixed(4)), ready: made.filter((s) => s.minis.find((m) => m.kind === k)!.status === 'ready').length, skip_reasons: reasons, by_type: byType }
}
cov.all_four = sets.filter((s) => s.minis.length === 4).length
cov.at_least_one = sets.filter((s) => s.minis.length >= 1).length
cov.none = sets.filter((s) => s.minis.length === 0).length
const hintOk = sets.filter((s) => s.hints)
cov.hints = { made: hintOk.length, share: Number((hintOk.length / total).toFixed(4)), steps_ready: Object.fromEntries([1, 2, 3, 4, 5].map((n) => [n, hintOk.filter((s) => s.hints!.steps[n - 1].status === 'ready').length])), skip_reasons: sets.filter((s) => !s.hints).reduce<Record<string, number>>((m, s) => { m[s.hintSkip!] = (m[s.hintSkip!] ?? 0) + 1; return m }, {}) }
fs.mkdirSync(path.join(out, 'work'), { recursive: true })
writeJson(path.join(out, 'e1-coverage.json'), cov)

// ── 표본 ─────────────────────────────────────────────────────
const used = new Set<string>()
const roundRobin = (cands: typeof sets, n: number) => {
  const byType = new Map<string, typeof sets>()
  for (const s of cands) byType.set(s.typeId ?? '?', [...(byType.get(s.typeId ?? '?') ?? []), s])
  const lists = [...byType.entries()].sort(([a], [b]) => h(a).localeCompare(h(b))).map(([, v]) => v.sort((a, b) => h(a.itemId).localeCompare(h(b.itemId))))
  const picked: typeof sets = []
  while (picked.length < n && lists.some((l) => l.length)) for (const l of lists) {
    if (picked.length >= n) break
    const s = l.shift()
    if (!s || used.has(s.itemId)) continue
    used.add(s.itemId)
    picked.push(s)
  }
  return picked
}
const context = (id: string, sentences: string[]) => { const it = items.get(id)!; return { item_id: id, type: it.type_id, stem: it.stem ?? '', passage: sentences.length ? sentences.map((s, i) => `[${i + 1}] ${s}`).join(' ') : (it.passage ?? ''), choices: (it.choices ?? []).map(String), answer: it.answer } }
const sentOf = new Map(sets.map((s) => [s.itemId, s]))
const sentencesOf = (id: string) => { const us = unitsBy.get(id) ?? []; const a = latest.get(id)!; const u = us.find((x) => x.units_version === a.units_version) ?? us[us.length - 1]; return u ? u.units.filter((x) => x.kind === 'sentence').sort((x, y) => x.n - y.n).map((x) => x.text) : [] }
const ready: unknown[] = []
const author: unknown[] = []
const index: unknown[] = []
for (const k of KINDS) for (const s of roundRobin(sets.filter((x) => x.minis.some((m) => m.kind === k)), Math.round(N_MINI / 4))) {
  const m = s.minis.find((x) => x.kind === k)!
  const id = `mini|${s.itemId}|${k}`
  index.push({ id, item_id: s.itemId, type: s.typeId, kind: k, status: m.status })
  if (m.status === 'ready') ready.push({ id, kind: k, mini: { stem: m.stem, options: m.options, answer: m.answer, target: m.target }, item: context(s.itemId, sentencesOf(s.itemId)) }) // 본 문항의 stem · answer 와 이름이 겹치지 않게 따로 담는다
  else author.push({ id, task: `mini-${k}`, stem: m.stem, target: m.target, ...context(s.itemId, sentencesOf(s.itemId)) })
}
for (const s of roundRobin(sets.filter((x) => x.hints), N_HINT)) {
  const id = `hint|${s.itemId}`
  index.push({ id, item_id: s.itemId, type: s.typeId, kind: 'hint' })
  author.push({ id, task: 'hints', steps: sentOf.get(s.itemId)!.hints!.steps, ...context(s.itemId, sentencesOf(s.itemId)) })
}
writeJson(path.join(out, 'work', 'ready-minis.json'), ready)
writeJson(path.join(out, 'work', 'sample-index.json'), index)
for (const f of fs.readdirSync(path.join(out, 'work')).filter((x) => /^author-\d+\.json$/.test(x))) fs.rmSync(path.join(out, 'work', f))
let c = 0
for (let i = 0; i < author.length; i += 25) { c += 1; writeJson(path.join(out, 'work', `author-${String(c).padStart(2, '0')}.json`), author.slice(i, i + 25)) }
console.log(JSON.stringify({ items: total, coverage: Object.fromEntries(KINDS.map((k) => [k, (cov[k] as { made: number }).made])), all_four: cov.all_four, none: cov.none, hints: hintOk.length, sample: { ready: ready.length, to_author: author.length, author_chunks: c } }))
