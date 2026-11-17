// apps/web/scripts/csat-cause-probe/export.mts
//
// **원인 확인 미니 문항 · 힌트(S4 P · 규칙 probe-2) — 전 문항 생성 범위(E1)와 검수 표본 내보내기.** 읽기 전용(DB 에 쓰지 않는다).
// 생성 규칙은 `src/lib/csat/cause-probe/build.ts`(순수 함수) 하나다 — 여기서는 자료를 읽어 그 함수에 넣을 뿐이다.
//
//   npx tsx scripts/csat-cause-probe/export.mts --out <_s/cause-evidence 폴더> [--prev work/sample-index.json] [--items a,b,c] [--new 50] [--seed ce2]
//
// 출력(<out>/work2/ — 1판 표본 · 결과는 work/ 에 그대로 둔다)
//   ../e1-coverage.v2.json    — 종류별(6종) 생성 가능 수 · 유형별 수 · 못 만드는 사유별 수
//   ready-minis.json          — 자료만으로 끝난 표본 미니 문항(근거 · 발문)
//   author-NN.json            — 글을 써야 하는 표본(낱말 · 문장 · 대조 · 지칭, 힌트의 빈 단계) + 문항 맥락
//   sample-index.json         — 표본 목록: group = same(1판과 같은 표본) | new(지칭 · 발문 새 표본) | pilot(--items 로 준 문항의 전 종류)
//                               1판 표본인데 새 규칙이 만들지 않는 것은 status = excluded + 사유
// ⚠️ work2/ 에는 기출 지문 · 선지 원문이 실린다 — 저장소 밖(공유 폴더)에만 둔다.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'
import { byIdChunks, keysetAll } from '../csat-lecture/keyset.mts'
import { buildProbeSet, CLOSED_KINDS, PROBE_KINDS, SCREEN_MISMATCH_REASON, type ProbeKind, type ProbeSet, type ProbeSource } from '../../src/lib/csat/cause-probe/build'
import { splitSentences } from '../../src/lib/csat/passage-skeleton'

if (!arg('out')) throw new Error('--out 이 필요하다')
const out = path.resolve(arg('out')!)
const work = path.join(out, arg('work', 'work2')!)
const seed = arg('seed', 'ce2')!
const N_NEW = Number(arg('new', '50'))
const pilotItems = (arg('items') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const h = (s: string) => createHash('md5').update(seed + s).digest('hex')
const db = await serviceDb()


type Ana = { item_id: string; version: number; required_vocab: string[] | null; answer_locus: { sentence_index?: number[]; reasoning?: string; quote?: string } | null; choice_analysis: { n?: number; verdict?: string; why_tempting?: string; how_to_reject?: string }[] | null; units_version: number | null }
type Item = { id: string; type_id: string | null; stem: string | null; passage: string | null; choices: unknown[] | null; answer: number | null }
type Unit = { item_id: string; units_version: number; input_hash: string; units: { n: number; kind: string; text: string }[] }

const items = new Map((await keysetAll<Item>(db, 'csat_items', 'id,type_id,stem,passage,choices,answer', 'id')).map((i) => [i.id, i]))
const itemIds = [...items.keys()]
const latest = new Map<string, Ana>()
// 문항마다 발행 판본이 여럿이다 — 문항 id 묶음으로 읽고, 가장 큰 version 을 고른다
for (const a of await byIdChunks<Ana>(db, 'csat_item_analyses', 'item_id,version,required_vocab,answer_locus,choice_analysis,units_version', 'item_id', itemIds, (q) => q.eq('status', 'published'))) if (a.version >= (latest.get(a.item_id)?.version ?? -1)) latest.set(a.item_id, a)
const unitsBy = new Map<string, Unit[]>()
for (const u of await byIdChunks<Unit>(db, 'csat_item_units', 'item_id,units_version,input_hash,units', 'item_id', itemIds, (q) => q.order('item_id').order('units_version'))) unitsBy.set(u.item_id, [...(unitsBy.get(u.item_id) ?? []), u])
// 문장 단위(csat_item_units)가 없는 문항은 화면의 「N번 문장」 을 정하는 같은 함수(passage-skeleton.splitSentences)로 나눈다.
// 분석의 문장 번호와 맞는지는 생성기가 인용문 대조로 다시 확인한다(근거 미니 문항)
// 같은 문항 · 같은 판에 원문 해시가 다른 행이 여럿 있을 수 있다(원문이 고쳐지면 그 판의 새 행이 더해지고 옛 행은 남는다 — 2026-11-15 실측 50문항).
// 지금 원문의 해시와 같은 행을 먼저 쓴다(옛 원문으로 만든 문장 목록을 집지 않게). 해시를 못 읽으면 예전처럼 판 번호만 본다.
const nowHash = new Map<string, string>()
for (let cursor: string | null = null; ; ) {
  let q = db.rpc('csat_units_build_input').select('id,input_hash').order('id').limit(1000)
  if (cursor != null) q = q.gt('id', cursor)
  const { data, error } = await q
  if (error) { console.warn(`지금 원문 해시를 읽지 못했다(${error.message}) — 판 번호만으로 고른다`); nowHash.clear(); break }
  const part = (data ?? []) as { id: string; input_hash: string }[]
  for (const r of part) nowHash.set(r.id, r.input_hash)
  if (part.length < 1000) break
  cursor = part[part.length - 1].id
}
const sentenceSource = new Map<string, 'units' | 'split'>()
const sentencesOf = (id: string): string[] => {
  const all0 = unitsBy.get(id) ?? []
  const fresh = all0.filter((x) => x.input_hash === nowHash.get(id))
  const us = fresh.length ? fresh : all0
  const a = latest.get(id)
  const u = us.find((x) => x.units_version === a?.units_version) ?? us[us.length - 1]
  if (u) { sentenceSource.set(id, 'units'); return u.units.filter((x) => x.kind === 'sentence').sort((x, y) => x.n - y.n).map((x) => x.text) }
  const p = items.get(id)?.passage ?? ''
  sentenceSource.set(id, 'split')
  return splitSentences(p).map((r) => p.slice(r.start, r.end).trim()).filter(Boolean)
}

// probe-7 — 글 채우기에 넘기는 문장 번호가 화면 문장 지도(passage-skeleton 의 splitSentences(passage) — 구운 골격과 같은 함수)와 같은가.
// 문장 단위 표에서 온 목록만 다를 수 있다. 삽입 표시 「( ① )」 와 공백은 빼고 문장마다 앞 40자를 견준다
const screenNorm = (x: string) => x.replace(/[(（]\s*[①②③④⑤]\s*[)）]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40)
const matchesScreen = (id: string, ss: string[]): boolean => {
  if (sentenceSource.get(id) !== 'units') return true
  const p = items.get(id)?.passage ?? ''
  const screen = splitSentences(p).map((r) => p.slice(r.start, r.end).trim()).filter(Boolean)
  return screen.length === ss.length && ss.every((x, i) => screenNorm(x) === screenNorm(screen[i]))
}

// 사전 뜻 — 필수 낱말(과 간단한 굴절 후보)만 읽는다. 뜻 후보 전체를 넘긴다(문맥 뜻은 글 채우기가 고른다)
const forms = (w: string) => { const x = w.toLowerCase().trim(); return [x, x.replace(/ies$/, 'y'), x.replace(/es$/, ''), x.replace(/s$/, ''), x.replace(/ed$/, ''), x.replace(/d$/, ''), x.replace(/ing$/, ''), x.replace(/ing$/, 'e'), x.replace(/ly$/, '')] }
const want = new Set<string>()
for (const a of latest.values()) for (const w of a.required_vocab ?? []) if (/^[A-Za-z][A-Za-z'-]*$/.test(w.trim())) for (const f of forms(w)) want.add(f)
const dict = new Map<string, string>()
const wl = [...want]
for (let i = 0; i < wl.length; i += 300) {
  const { data, error } = await db.from('shared_dictionary').select('word,meaning_ko').in('word', wl.slice(i, i + 300))
  if (error) throw new Error(error.message)
  for (const r of data ?? []) if (r.meaning_ko && !dict.has((r.word as string).toLowerCase())) dict.set((r.word as string).toLowerCase(), String(r.meaning_ko).trim())
}
const meaningOf = (w: string) => { for (const f of forms(w)) { const m = dict.get(f); if (m) return m } return null }

const sets = new Map<string, ProbeSet & { typeId: string | null }>()
for (const [id, a] of [...latest.entries()].sort(([x], [y]) => x.localeCompare(y))) {
  const it = items.get(id)
  if (!it || it.answer == null || !Array.isArray(it.choices)) continue
  const src: ProbeSource = {
    itemId: id, typeId: it.type_id, stem: it.stem ?? '', sentences: sentencesOf(id), choices: it.choices.map(String), answer: it.answer,
    requiredVocab: a.required_vocab ?? [],
    evidenceSentences: (a.answer_locus?.sentence_index ?? []).filter((n) => Number.isInteger(n)),
    evidenceQuote: a.answer_locus?.quote ?? null,
    evidenceReasoning: a.answer_locus?.reasoning ?? null,
    distractors: (a.choice_analysis ?? []).filter((c) => c?.n != null && c.verdict !== 'correct').map((c) => ({ n: c.n!, whyTempting: c.why_tempting ?? null, howToReject: c.how_to_reject ?? null })),
    meaningOf,
  }
  src.sentencesMatchScreen = matchesScreen(id, src.sentences)
  sets.set(id, { ...buildProbeSet(src), typeId: it.type_id })
}
const list = [...sets.values()]

// ── E1 생성 범위 ─────────────────────────────────────────────
const total = list.length
const cov: Record<string, unknown> = { rev: list[0]?.rev, items: total, sentence_source: { units: [...sentenceSource.values()].filter((v) => v === 'units').length, split: [...sentenceSource.values()].filter((v) => v === 'split').length } }
for (const k of PROBE_KINDS) {
  const reasons: Record<string, number> = {}
  const byType: Record<string, { made: number; total: number }> = {}
  let made = 0
  let ready = 0
  for (const s of list) {
    const e = (byType[s.typeId ?? '?'] ??= { made: 0, total: 0 })
    e.total += 1
    const m = s.minis.find((x) => x.kind === k)
    if (m) { made += 1; e.made += 1; if (m.status === 'ready') ready += 1 }
    const sk = s.skipped.find((x) => x.kind === k)
    if (sk) reasons[sk.reason] = (reasons[sk.reason] ?? 0) + 1
  }
  cov[k] = { made, share: Number((made / total).toFixed(4)), ready, skip_reasons: reasons, by_type: byType }
}
cov.screen_mismatch = list.filter((s) => s.skipped.some((x) => x.reason === SCREEN_MISMATCH_REASON) || s.hintSkip === SCREEN_MISMATCH_REASON).length
cov.at_least_one = list.filter((s) => s.minis.length >= 1).length
cov.none = list.filter((s) => s.minis.length === 0).length
cov.hints = {
  made: list.filter((s) => s.hints).length,
  five_steps: list.filter((s) => s.hints?.lastStep === 5).length,
  four_steps: list.filter((s) => s.hints?.lastStep === 4).length,
  skip_reasons: list.filter((s) => !s.hints).reduce<Record<string, number>>((m, s) => { m[s.hintSkip!] = (m[s.hintSkip!] ?? 0) + 1; return m }, {}),
}
fs.mkdirSync(work, { recursive: true })
writeJson(path.join(out, 'e1-coverage.v2.json'), cov)
// 문항별로 뼈대를 낼 수 있는 종류 — 「후속 확인 가능」 표시의 재료(검수 통과 여부는 여기에 없다)
writeJson(path.join(out, 'item-kinds.v2.json'), Object.fromEntries(list.map((s) => [s.itemId, { type: s.typeId, kinds: s.minis.map((m) => m.kind), hint_steps: s.hints?.lastStep ?? 0 }])))

// ── 표본 ─────────────────────────────────────────────────────
// 안내문 · 도표(학평 R-NOTICE · R-CHART 187문항)는 문장 단위 목록에 「줄」(kind 'line' — 불릿 · ※ 줄)이 섞여 있다. 문장만 이어 붙이면 그 줄이 빠져
// 글 채우기 · 검수가 **잘린 지문**을 보게 된다(2026-11-15 — 정답 근거 줄이 빠져 검수자가 본 문항 정답을 의심했다). 문장 목록이 원문의 90% 미만을 덮으면
// 번호 붙인 문장 대신 **원문 전체**를 준다(그런 유형은 문장 번호를 쓰는 미니 문항 · 힌트를 애초에 만들지 않는다).
const covers = (id: string, ss: string[]) => { const p = (items.get(id)?.passage ?? '').length; return p === 0 || ss.join(' ').length / p >= 0.9 }
const context = (id: string) => { const it = items.get(id)!; const ss = sentencesOf(id); return { item_id: id, analysis_version: latest.get(id)?.version ?? null, type: it.type_id, stem: it.stem ?? '', passage: ss.length && covers(id, ss) ? ss.map((s, i) => `[${i + 1}] ${s}`).join(' ') : (it.passage ?? ''), choices: (it.choices ?? []).map(String), answer: it.answer } }
const ready: unknown[] = []
const author: unknown[] = []
const index: Record<string, unknown>[] = []
const seen = new Set<string>()
const s0 = (itemId: string) => sets.get(itemId)?.typeId ?? null
const addMini = (group: string, itemId: string, k: ProbeKind) => {
  const id = `mini|${itemId}|${k}`
  if (seen.has(`${group}|${id}`)) return
  seen.add(`${group}|${id}`)
  const s = sets.get(itemId)
  if (CLOSED_KINDS.has(k)) { index.push({ id, group, item_id: itemId, type: s0(itemId), kind: k, status: 'excluded', reason: '닫힌 종류(S6 §0-1)' }); return }
  const m = s?.minis.find((x) => x.kind === k)
  if (!s || !m) { index.push({ id, group, item_id: itemId, type: s?.typeId ?? null, kind: k, status: 'excluded', reason: s?.skipped.find((x) => x.kind === k)?.reason ?? '문항 없음' }); return }
  index.push({ id, group, item_id: itemId, type: s.typeId, kind: k, status: m.status })
  if (m.status === 'ready') ready.push({ id, group, kind: k, mini: { stem: m.stem, options: m.options, answer: m.answer, target: m.target }, item: context(itemId) })
  else author.push({ id, group, task: `mini-${k}`, mini_stem: m.stem, target: m.target, item: context(itemId) })
}
const addHint = (group: string, itemId: string) => {
  const id = `hint|${itemId}`
  if (seen.has(`${group}|${id}`)) return
  seen.add(`${group}|${id}`)
  const s = sets.get(itemId)
  if (!s?.hints) { index.push({ id, group, item_id: itemId, type: s?.typeId ?? null, kind: 'hint', status: 'excluded', reason: s?.hintSkip ?? '문항 없음' }); return }
  index.push({ id, group, item_id: itemId, type: s.typeId, kind: 'hint', status: 'needs_authoring', last_step: s.hints.lastStep })
  author.push({ id, group, task: 'hints', steps: s.hints.steps, last_step: s.hints.lastStep, item: context(itemId) })
}
// (1) 1판과 같은 표본
const prevPath = path.resolve(out, arg('prev', 'work/sample-index.json')!)
if (arg('prev') !== 'none' && fs.existsSync(prevPath)) for (const p of JSON.parse(fs.readFileSync(prevPath, 'utf8')) as { item_id: string; kind: string }[]) {
  if (p.kind === 'hint') addHint('same', p.item_id)
  else addMini('same', p.item_id, p.kind as ProbeKind)
}
// (2) 새 2종 표본 — 유형을 돌아가며
for (const k of (N_NEW > 0 ? ['ref', 'stem'] : []) as ProbeKind[]) {
  const byType = new Map<string, string[]>()
  for (const s of list) if (s.minis.some((m) => m.kind === k)) byType.set(s.typeId ?? '?', [...(byType.get(s.typeId ?? '?') ?? []), s.itemId])
  const lists = [...byType.entries()].sort(([a], [b]) => h(a).localeCompare(h(b))).map(([, v]) => v.sort((a, b) => h(a).localeCompare(h(b))))
  let got = 0
  while (got < N_NEW && lists.some((l) => l.length)) for (const l of lists) { if (got >= N_NEW) break; const id = l.shift(); if (!id) continue; addMini('new', id, k); got += 1 }
}
// (3) 시범 문항 — 만들 수 있는 전 종류 + 힌트
const itemsGroup = arg('group', 'pilot')!
for (const id of pilotItems) { for (const k of PROBE_KINDS) addMini(itemsGroup, id, k); addHint(itemsGroup, id) }

writeJson(path.join(work, 'ready-minis.json'), ready)
writeJson(path.join(work, 'sample-index.json'), index)
for (const f of fs.readdirSync(work).filter((x) => /^author-\d+\.json$/.test(x))) fs.rmSync(path.join(work, f))
let c = 0
for (let i = 0; i < author.length; i += 25) { c += 1; writeJson(path.join(work, `author-${String(c).padStart(2, '0')}.json`), author.slice(i, i + 25)) }
const cnt = (g: string) => index.filter((x) => x.group === g).reduce<Record<string, number>>((m, x) => { const k = `${x.kind}:${x.status === 'excluded' ? 'excluded' : 'made'}`; m[k] = (m[k] ?? 0) + 1; return m }, {})
console.log(JSON.stringify({ items: total, coverage: Object.fromEntries(PROBE_KINDS.map((k) => [k, (cov[k] as { made: number }).made])), none: cov.none, hints: cov.hints, sample: { same: cnt('same'), new: cnt('new'), pilot: cnt('pilot'), ready: ready.length, to_author: author.length, author_chunks: c } }))
