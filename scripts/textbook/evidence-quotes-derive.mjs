// scripts/textbook/evidence-quotes-derive.mjs
//
// **정답 근거 구절 드레인 — 꼭지 문항 해설 속 영어 인용을 지문 자리로(answer_key.evidence_quotes).**
//
// LLM 을 쓰지 않는다. 문장을 고치거나 지어내지 않는다. 판정은 화면과 같은 공용 모듈 하나
// (apps/web/src/lib/csat/evidence-quotes.ts — splitExplanation · quoteMatches · evidenceQuotesOf)를 쓴다(복사 금지).
//   · 해설 = answer_key.explanation_ko 우선, 없으면 rationale_ko(lib/learner/dcp.ts pickExplanationText 와 같은 순서)
//   · 큰따옴표 · 작은따옴표 안 영어 구절이 지문에 글자 그대로(낱말 경계) 있는 것만
//   · choice: 해설을 「오답:」 에서 자를 수 있으면 정답 까닭 쪽 = null, 선지 조각 = 그 번호(1~5). 못 자르면 전부 null
//   · { quote, choice, start, end } — start/end 는 payload.passage 의 글자 자리, passage.slice(start,end) === quote
//
// 세 단계(기존 드레인과 같은 export → 파일 → import 모양). 출력은 전부 .local/csat-goal-handoff/evidence/ 아래.
//   ① --export      DB 읽기만: 은행 문항(bank_item.state = admitted)의 csat_dcp_items → input.json
//   ② (기본) dry-run 파일만: input.json → report.json · report.md(전체 · 해설이 잘린 비율 · 인용이 맞은 문항 · 유형별 · 표본 20) · apply.json
//   ③ --apply       DB 쓰기: apply.json 의 줄마다 그 행을 다시 읽어 같은 규칙으로 다시 재고, 기존 answer_key 를 읽어
//                   evidence_quotes 키 하나만 더해 쓴다(통째로 덮지 않음 · 해설이 바뀌었으면 건너뜀). 건너뛴 수와 까닭을 찍는다.
//
// ⚠️ 은행 판 지문(digest) — bank_item.admitted_digest = sha256(payload · answer_key) 이고 학습자에게 나가는 문항은
//    「admitted 이고 digest 가 지금 행과 같은 것」뿐이다(20261116150100_bank_item.sql · bank_item_is_live).
//    answer_key 에 키를 더하면 digest 가 어긋나 **그 문항이 꼭지에서 빠진다.** 그래서 --apply 는
//    admitted 은행 문항을 쓰지 않고 「digest 결속」 으로 건너뛴다(재입고 · digest 갱신은 별도 결정 — 이 스크립트가 하지 않는다).
//    화면(StagedChoice)은 저장된 자료가 없으면 같은 공용 규칙으로 틀린 뒤 해설에서 바로 뽑으므로, 저장 없이도 같은 선이 그어진다.
//
// 재실행 안전: ①② 는 읽기 · 파일 쓰기만. ③ 은 이미 같은 evidence_quotes 가 있으면 건너뛴다.
//
// 실행(저장소 뿌리에서 · 루트 devDependency tsx — 다른 scripts/textbook/*.mjs 와 같은 방식, 내려받기 없음):
//   pnpm exec tsx scripts/textbook/evidence-quotes-derive.mjs --export
//   pnpm exec tsx scripts/textbook/evidence-quotes-derive.mjs
//   pnpm exec tsx scripts/textbook/evidence-quotes-derive.mjs --apply
//   차례대로 ①② 만: .local/run-evidence-dryrun.cmd(출력 .local/csat-goal-handoff/evidence/dryrun.log)
//   선택: --in <파일>(기본 input.json) · --out <폴더>(기본 .local/csat-goal-handoff/evidence)

import fs from 'node:fs'
import path from 'node:path'

import { evidenceQuotesOf, splitExplanation } from '../../apps/web/src/lib/csat/evidence-quotes.ts'

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : null }
const OUT = path.resolve(arg('out') ?? '.local/csat-goal-handoff/evidence')
const IN = path.resolve(arg('in') ?? path.join(OUT, 'input.json'))
const MODE = process.argv.includes('--export') ? 'export' : process.argv.includes('--apply') ? 'apply' : 'dry-run'

/** lib/learner/dcp.ts pickExplanationText 와 같은 순서 */
export function explanationOf(key) {
  if (!key || typeof key !== 'object') return null
  for (const k of ['explanation_ko', 'rationale_ko']) if (typeof key[k] === 'string' && key[k].trim()) return { field: k, text: key[k].trim() }
  return null
}

/** 한 문항 → 판정 줄(순수) */
export function deriveRow(row) {
  const passage = typeof row?.payload?.passage === 'string' ? row.payload.passage : ''
  const ex = explanationOf(row?.answer_key)
  const quotes = ex && passage ? evidenceQuotesOf(ex.text, passage) : []
  return {
    id: row.id, type: row.type ?? '?',
    has_explanation: !!ex, split: !!(ex && splitExplanation(ex.text)),
    quoted: ex ? /"[^"]+"|“[^”]+”|‘[^’]+’|'[^'\n]+'/.test(ex.text) : false,
    evidence_quotes: quotes,
  }
}

/** 판정 줄 → 보고서(순수) */
export function reportOf(rows) {
  const n = rows.length
  const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0)
  const withEx = rows.filter((r) => r.has_explanation)
  const split = withEx.filter((r) => r.split)
  const matched = rows.filter((r) => r.evidence_quotes.length > 0)
  const byType = {}
  for (const r of rows) {
    const t = (byType[r.type] ??= { items: 0, explanation: 0, split: 0, quoted: 0, matched: 0, answer_side: 0, choice_side: 0 })
    t.items++; if (r.has_explanation) t.explanation++; if (r.split) t.split++; if (r.quoted) t.quoted++
    if (r.evidence_quotes.length) t.matched++
    if (r.evidence_quotes.some((q) => q.choice === null)) t.answer_side++
    if (r.evidence_quotes.some((q) => q.choice !== null)) t.choice_side++
  }
  // 표본 20 — 맞은 문항에서 고르게(같은 유형만 몰리지 않게 id 순으로 등간격)
  const pool = [...matched].sort((a, b) => String(a.id).localeCompare(String(b.id)))
  const step = pool.length > 20 ? pool.length / 20 : 1
  const sample = Array.from({ length: Math.min(20, pool.length) }, (_, i) => pool[Math.floor(i * step)])
  return {
    items: n, with_explanation: withEx.length,
    split: { n: split.length, pct_of_explained: pct(split.length, withEx.length) },
    quoted: { n: rows.filter((r) => r.quoted).length },
    matched: { n: matched.length, pct_of_items: pct(matched.length, n), quotes: matched.reduce((s, r) => s + r.evidence_quotes.length, 0) },
    by_type: byType, sample,
  }
}

function mdOf(rep, at) {
  const L = [`# 정답 근거 구절 dry-run — ${at}`, '', `- 전체 문항 ${rep.items} · 해설 있음 ${rep.with_explanation}`,
    `- 해설이 잘린(「오답:」 으로 정답 까닭 · 선지별) 문항 ${rep.split.n} = 해설 있는 문항의 ${rep.split.pct_of_explained}%`,
    `- 따옴표 인용이 있는 해설 ${rep.quoted.n} · 인용이 지문에 글자 그대로 맞은 문항 ${rep.matched.n}(${rep.matched.pct_of_items}%) · 구절 ${rep.matched.quotes}`,
    '', '| 유형 | 문항 | 해설 | 잘림 | 인용 | 맞음 | 정답 쪽 | 선지 쪽 |', '|---|---|---|---|---|---|---|---|']
  for (const [t, v] of Object.entries(rep.by_type).sort()) L.push(`| ${t} | ${v.items} | ${v.explanation} | ${v.split} | ${v.quoted} | ${v.matched} | ${v.answer_side} | ${v.choice_side} |`)
  L.push('', '## 표본 20', '')
  for (const s of rep.sample) L.push(`- \`${s.id}\` ${s.type} · ${s.evidence_quotes.map((q) => `${q.choice ?? '정답'}: "${q.quote}" @${q.start}`).join(' · ')}`)
  return L.join('\n') + '\n'
}

async function db() {
  const { loadEnv } = await import('./volume-pool.mjs')
  loadEnv()
  const { createClient } = await import('@supabase/supabase-js')
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
}

async function exportRows() {
  const { fetchAllKeyset, fetchAllIn } = await import('./volume-pool.mjs')
  const c = await db()
  const bank = await fetchAllKeyset(c, 'bank_item', 'item_id, state, admitted_digest', 'item_id', 1000, (q) => q.eq('state', 'admitted'))
  const items = await fetchAllIn(c, 'csat_dcp_items', 'id, type, payload, answer_key', 'id', bank.map((b) => b.item_id), ['id'])
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(IN, JSON.stringify({ exported_at: new Date().toISOString(), source: 'bank_item admitted → csat_dcp_items', rows: items }, null, 1))
  console.log(`export: 은행 문항 ${bank.length} · 읽은 행 ${items.length} → ${IN}`)
}

function dryRun() {
  const input = JSON.parse(fs.readFileSync(IN, 'utf8'))
  const rows = (Array.isArray(input) ? input : input.rows ?? []).map(deriveRow)
  const rep = reportOf(rows)
  const at = new Date().toISOString()
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ at, input: IN, ...rep }, null, 1))
  fs.writeFileSync(path.join(OUT, 'report.md'), mdOf(rep, at))
  const apply = rows.filter((r) => r.evidence_quotes.length > 0).map((r) => ({ id: r.id, evidence_quotes: r.evidence_quotes }))
  fs.writeFileSync(path.join(OUT, 'apply.json'), JSON.stringify({ at, n: apply.length, rows: apply }, null, 1))
  console.log(`dry-run: 문항 ${rep.items} · 잘림 ${rep.split.n}(${rep.split.pct_of_explained}%) · 맞음 ${rep.matched.n}(${rep.matched.pct_of_items}%) → ${OUT}/report.md · apply.json ${apply.length}줄`)
}

async function apply() {
  const { fetchAllIn } = await import('./volume-pool.mjs')
  const plan = JSON.parse(fs.readFileSync(path.join(OUT, 'apply.json'), 'utf8')).rows ?? []
  const c = await db()
  const ids = plan.map((r) => r.id)
  const live = new Map((await fetchAllIn(c, 'csat_dcp_items', 'id, type, payload, answer_key', 'id', ids, ['id'])).map((r) => [r.id, r]))
  const admitted = new Set((await fetchAllIn(c, 'bank_item', 'item_id, state', 'item_id', ids, ['item_id'])).filter((b) => b.state === 'admitted').map((b) => b.item_id))
  const skipped = {}, skip = (why) => { skipped[why] = (skipped[why] ?? 0) + 1 }
  let wrote = 0
  for (const p of plan) {
    const row = live.get(p.id)
    if (!row) { skip('행 없음'); continue }
    if (admitted.has(p.id)) { skip('digest 결속(admitted 은행 문항 — 쓰면 꼭지에서 빠진다)'); continue }
    const again = deriveRow(row).evidence_quotes
    if (JSON.stringify(again) !== JSON.stringify(p.evidence_quotes)) { skip('해설 · 지문이 dry-run 뒤 바뀜'); continue }
    if (!again.length) { skip('구절 없음'); continue }
    const cur = row.answer_key ?? {}
    if (Array.isArray(cur.evidence_quotes) && cur.evidence_quotes.length === again.length && cur.evidence_quotes.every((q, i) => q.quote === again[i].quote && q.start === again[i].start && q.choice === again[i].choice)) { skip('이미 같음'); continue }
    const { error } = await c.from('csat_dcp_items').update({ answer_key: { ...cur, evidence_quotes: again } }).eq('id', p.id)
    if (error) { skip(`쓰기 실패: ${error.message}`); continue }
    wrote++
  }
  console.log(`apply: 계획 ${plan.length} · 씀 ${wrote} · **건너뜀 ${plan.length - wrote}**`)
  for (const [why, n] of Object.entries(skipped)) console.log(`  · ${why}: ${n}`)
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
if (isMain) {
  if (MODE === 'export') await exportRows()
  else if (MODE === 'apply') await apply()
  else dryRun()
}
