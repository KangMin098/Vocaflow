// apps/web/scripts/csat-hakpyeong/hyphen-rebind.mts
//
// **학평 지문의 붙임표 복원 — 한 회차의 치환안과 기계 검증(S19 §1-3 · §1-4). 지금은 예행만(DB 에 쓰지 않는다).**
//
// 입력: 고친 추출기로 다시 뜬 코퍼스(`corpus-hakpyeong.json` — 붙임표는 문제지 글리프의 U+00AD 자리에서만 되살아난다).
// 문항마다:
//   ① 지문 · 선지의 치환안 — DB 글과 코퍼스 글을 글자 차례로 맞춰, **글자 사이에 붙임표 하나를 끼우는 것**만 받아들인다.
//      그 밖의 차이(다른 글자 · 공백 · 순서 · 띄어 쓴 꼴 `e mail` → `e-mail`)가 하나라도 있으면 그 문항은 치환하지 않는다(사유 기록).
//   ② 문장 수와 문장 경계가 같은가(경계는 끼운 붙임표 수만큼만 밀린다).
//   ③ 같은 치환을 한 분석 · 골격 · 미니 문항의 영어 인용이 새 지문에서 다시 찾아지는가(자리를 찾은 앵커와 그 문장 번호가 앞뒤 같다).
//   ④ 정답 · 발문 · 배점은 건드리지 않는다(치환안에 없다).
//   --tail <문항 id> : 요약 문항 지문 끝의 선지 표 머리 `(A) (B)` 를 잘라 내는 안을 함께 본다(문장 수가 꼬리 하나만 준다 · 나머지 경계 불변).
//
//   npx tsx scripts/csat-hakpyeong/hyphen-rebind.mts --exam H2609G1 --corpus <고친 corpus-hakpyeong.json> --out <보고 JSON> [--tail H2609G1#40]
import fs from 'node:fs'
import path from 'node:path'

// @ts-expect-error — 형 선언이 없는 스크립트 모듈(순수 함수만 쓴다)
import { locateChoice } from '../../../../scripts/csat/lib-fragments.mjs'
import { buildSkeleton, splitSentences } from '../../src/lib/csat/passage-skeleton'
import { findQuote } from '../../src/lib/csat/quote-match'
import { arg, serviceDb } from '../csat-lecture/env.mts'

if (!arg('exam') || !arg('corpus') || !arg('out')) throw new Error('--exam · --corpus · --out 이 필요하다')
const EXAM = arg('exam')!
const TAIL = arg('tail') ?? null
type C = { id: string; passage: string | null; choices: unknown[] | null }
const corpus = new Map((JSON.parse(fs.readFileSync(path.resolve(arg('corpus')!), 'utf8')) as { items: C[] }).items.map((x) => [x.id, x]))
// 붙임표의 양옆 — 글자 또는 숫자(`T-1000` · `19th-century`)
const isLetter = (ch: string | undefined) => ch != null && /[A-Za-z0-9]/.test(ch)

/** DB 글 d 에 코퍼스 글 c 의 붙임표를 끼운다 — 「글자 사이에 붙임표 하나」 말고 다른 차이가 있으면 사유를 돌려준다 */
export function insertHyphens(d: string, c: string): { text: string; inserted: number[] } | { why: string } {
  const out: string[] = []
  const inserted: number[] = []
  let i = 0, j = 0
  while (i < d.length || j < c.length) {
    if (i < d.length && j < c.length && d[i] === c[j]) { out.push(d[i]); i += 1; j += 1; continue }
    if (j < c.length && c[j] === '-' && isLetter(c[j - 1]) && isLetter(c[j + 1]) && i < d.length && d[i] === c[j + 1] && isLetter(d[i - 1])) { inserted.push(out.length); out.push('-'); j += 1; continue }
    return { why: `붙임표 말고 다른 차이(DB ${JSON.stringify(d.slice(Math.max(0, i - 12), i + 12))} · 문제지 ${JSON.stringify(c.slice(Math.max(0, j - 12), j + 12))})` }
  }
  return { text: out.join(''), inserted }
}

const db = await serviceDb()
const itemsQ = await db.from('csat_items').select('id,no,type_id,stem,passage,choices,answer,points,body_ok').eq('exam_id', EXAM).gte('no', 18).order('no').limit(100)
if (itemsQ.error) throw new Error(itemsQ.error.message)
type Item = { id: string; no: number; type_id: string | null; stem: string | null; passage: string | null; choices: unknown[] | null; answer: number | null; points: number | null; body_ok: boolean | null }
const items = itemsQ.data as Item[]
const ids = items.map((i) => i.id)
type Ana = { id: string; item_id: string; version: number; status: string; answer_locus: { quote?: string } | null; choice_analysis: Record<string, unknown>[] | null; required_vocab: unknown; solve_procedure: unknown; measured_ability: unknown; design_intent: unknown }
const anaQ = await db.from('csat_item_analyses').select('id,item_id,version,status,answer_locus,choice_analysis,required_vocab,solve_procedure,measured_ability,design_intent').in('item_id', ids).eq('status', 'published').limit(1000)
if (anaQ.error) throw new Error(anaQ.error.message)
const ana = new Map<string, Ana>()
for (const a of anaQ.data as Ana[]) if (!ana.has(a.item_id) || a.version > ana.get(a.item_id)!.version) ana.set(a.item_id, a)
const prQ = await db.from('csat_cause_probe').select('probe_id,item_id,kind,state,content').in('item_id', ids).limit(1000)
if (prQ.error) throw new Error(prQ.error.message)
const probes = prQ.data as { probe_id: string; item_id: string; kind: string; state: string; content: unknown }[]

/** 골격 굽기(build-skeleton-data.mjs)와 같은 앵커 — 정답 근거 인용 + 선지별 자리. 자리를 찾은 앵커의 문장 번호만 돌려준다 */
function placements(passage: string, a: Ana | undefined): Record<string, number[]> {
  if (!a) return {}
  const anchors: { id: string; quote: string; from: string }[] = []
  if (a.answer_locus?.quote) anchors.push({ id: 'answer', quote: a.answer_locus.quote, from: 'answer' })
  for (const ch of a.choice_analysis ?? []) { if (ch.n == null) continue; const hit = locateChoice(ch, passage, findQuote) as { quote: string; from: string } | null; if (hit) anchors.push({ id: `reject:${ch.n}`, quote: hit.quote, from: hit.from }) }
  const { placements: pl } = buildSkeleton(passage, anchors as never)
  return Object.fromEntries((pl as { id: string; sentences: number[] }[]).map((p) => [p.id, p.sentences]))
}
const replaceWords = (v: unknown, map: Map<string, string>): unknown => {
  if (typeof v === 'string') { let s = v; for (const [g, h] of map) s = s.replace(new RegExp(`(?<![A-Za-z-])${g}(?![A-Za-z-])`, 'g'), h); return s }
  if (Array.isArray(v)) return v.map((x) => replaceWords(x, map))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, replaceWords(x, map)]))
  return v
}

const rows: Record<string, unknown>[] = []
for (const it of items) {
  const c = corpus.get(it.id)
  const row: Record<string, unknown> = { id: it.id, type: it.type_id, published: ana.has(it.id) }
  let passage = it.passage ?? ''
  const tailCut = TAIL === it.id
  if (tailCut) {
    const m = /\s*\(A\)\s*\(B\)\s*$/.exec(passage)
    row.tail = m ? { cut_chars: m[0].length } : { why: '꼬리 없음' }
    if (m) passage = passage.slice(0, m.index)
  }
  const target = tailCut ? String(c?.passage ?? '').replace(/\s*\(A\)\s*\(B\)\s*$/, '') : String(c?.passage ?? '')
  const p = c ? insertHyphens(passage, target) : { why: '코퍼스에 없음' }
  // 삽입 문항의 DB 선지는 옛 꼴(문장 조각)이고 코퍼스는 위치 기호라 글자 차례로 맞출 수 없다 — 지문에서 정해진 낱말 치환만 뒤에서 적용한다
  const fragmentChoices = it.type_id === 'R-INSERT' && (c?.choices ?? []).every((x) => /^[①②③④⑤]$/.test(String(x)))
  let choices = (it.choices ?? []).map((x, k) => (fragmentChoices ? ({ text: String(x ?? ''), inserted: [] as number[] }) : insertHyphens(String(x ?? ''), String((c?.choices ?? [])[k] ?? ''))))
  const pOk = 'text' in p
  const cOk = choices.every((x) => 'text' in x)
  const nP = pOk ? p.inserted.length : 0
  const nC = cOk ? choices.reduce((a, x) => a + ('text' in x ? x.inserted.length : 0), 0) : 0
  row.passage_hyphens = nP; row.choice_hyphens = nC
  if (!pOk) row.passage_why = (p as { why: string }).why
  if (!cOk) row.choices_why = choices.filter((x) => 'why' in x).map((x) => (x as { why: string }).why)
  row.changes = pOk && cOk && (nP + nC > 0 || (tailCut && passage !== (it.passage ?? '')))
  if (!row.changes) { rows.push(row); continue }
  const newPassage = (p as { text: string }).text
  let newChoices = choices.map((x) => (x as { text: string }).text)
  // 낱말 단위 치환표 — 이 문항에서 실제로 붙임표가 끼워진 낱말(붙은 꼴 → 붙임표 꼴)
  const map = new Map<string, string>()
  for (const w of [newPassage, ...newChoices].join(' ').match(/[A-Za-z]+(?:-[A-Za-z]+)+/g) ?? []) { const g = w.split('-').join(''); if (g !== w && new RegExp(`(?<![A-Za-z-])${g}(?![A-Za-z-])`).test([it.passage ?? '', ...(it.choices ?? []).map(String)].join(' '))) map.set(g, w) }
  row.words = [...map].map(([g, h]) => `${g}→${h}`)
  if (fragmentChoices) { newChoices = newChoices.map((x) => replaceWords(x, map) as string); row.choice_hyphens = newChoices.reduce((a2, x, k) => a2 + (x.length - String((it.choices ?? [])[k] ?? '').length), 0); choices = [] }
  // ② 문장 수 · 경계
  const before = splitSentences(it.passage ?? '')
  const after = splitSentences(newPassage)
  const ins = (p as { inserted: number[] }).inserted
  const shift = (pos: number) => pos + ins.filter((x) => x < pos + ins.filter((y) => y < pos).length).length
  const expectCount = tailCut ? before.length - 1 : before.length
  const same = after.length === expectCount && after.every((s, k) => {
    const b = before[k]
    const text = (x: string, r: { start: number; end: number }) => x.slice(r.start, r.end).replace(/-/g, '').trim()
    return text(newPassage, s) === text(it.passage ?? '', b)
  })
  void shift
  row.sentences = { before: before.length, after: after.length, boundaries_same: same, ...(tailCut ? { dropped: (it.passage ?? '').slice(before[before.length - 1].start).trim() } : {}) }
  // ③ 분석 · 골격 인용
  const a = ana.get(it.id)
  const a2 = a ? (replaceWords(a, map) as Ana) : undefined
  const plBefore = placements(it.passage ?? '', a)
  const plAfter = placements(newPassage, a2)
  const anaChanged = a ? JSON.stringify(a) !== JSON.stringify(a2) : false
  const quoteOk = !a?.answer_locus?.quote || findQuote(newPassage, a2!.answer_locus!.quote!) != null
  row.analysis = { has: Boolean(a), version: a?.version ?? null, text_changed: anaChanged, answer_quote_found: quoteOk, anchors_before: Object.keys(plBefore).length, anchors_after: Object.keys(plAfter).length, placements_same: JSON.stringify(plBefore) === JSON.stringify(plAfter) }
  // 미니 문항 · 단서 — 같은 치환
  const mine = probes.filter((x) => x.item_id === it.id)
  const changedProbes = mine.filter((x) => JSON.stringify(replaceWords(x.content, map)) !== JSON.stringify(x.content))
  // 치환 뒤에도 붙은 꼴이 남아 있으면(낱말 일부로 쓰인 경우 등) 표시
  const leftover = [...map.keys()].filter((g) => new RegExp(`(?<![A-Za-z-])${g}(?![A-Za-z-])`).test(JSON.stringify([a2, mine.map((x) => replaceWords(x.content, map))])))
  row.probes = { rows: mine.length, changed: changedProbes.map((x) => `${x.kind}${x.state === 'open' ? '' : '(닫힘)'}`), glued_left: leftover }
  row.pass = same && quoteOk && (row.analysis as { placements_same: boolean }).placements_same && leftover.length === 0
  rows.push(row)
}
const changed = rows.filter((r) => r.changes)
const summary = {
  exam: EXAM, items: rows.length, published: rows.filter((r) => r.published).length,
  to_change: changed.length, passage_hyphens: changed.reduce((a, r) => a + Number(r.passage_hyphens), 0), choice_hyphens: changed.reduce((a, r) => a + Number(r.choice_hyphens), 0),
  not_eligible: rows.filter((r) => r.passage_why || r.choices_why).map((r) => `${r.id}: ${String(r.passage_why ?? (r.choices_why as string[])[0]).slice(0, 110)}`),
  verify_pass: changed.filter((r) => r.pass).length, verify_fail: changed.filter((r) => !r.pass).map((r) => r.id),
  published_to_be_held: changed.filter((r) => r.published).length, analyses_text_changed: changed.filter((r) => (r.analysis as { text_changed: boolean }).text_changed).length, probes_changed: changed.reduce((a, r) => a + (r.probes as { changed: string[] }).changed.length, 0),
}
fs.writeFileSync(path.resolve(arg('out')!), JSON.stringify({ summary, rows }, null, 1))
console.log(JSON.stringify(summary))
for (const r of changed) console.log(`${r.id} ${r.type} 지문+${r.passage_hyphens} 선지+${r.choice_hyphens} ${JSON.stringify(r.words)} 문장 ${JSON.stringify(r.sentences)} 분석 ${JSON.stringify(r.analysis)} 미니 ${JSON.stringify(r.probes)} → ${r.pass ? '통과' : '떨어짐'}`)
