// scripts/csat/method/m5/overlay/compose-overlay.mjs
// 분석 overlay 조립 — 조가 쓴 고침(out/<type>.json)을 원본(in/<type>.json)에 대어
// docs/csat-learner/method/analysis-overlay/<type>.json 줄로 만든다. DB 쓰기 없음. 재실행 안전(덮어쓴다).
//
//   고침 꼴(out/<type>.json):
//     { type_id, report: { recurring_traps: [{ trap, count, signature }] },
//       items: [{ item_id, design_intent, solve_procedure: [{ step, on_fail }],
//                 choices: [{ n, trap, why_tempting, how_to_reject }] }] }   ← 오답 선지만
//
//   지키는 것(어기면 그 줄을 버리고 이유를 센다):
//     · 정답 · 근거 자리는 바꾸지 않는다 — verdict · why_correct · 정답 선지 · answer_locus 는 원본 그대로 싣는다.
//     · trap 은 원장 오답 갈래 1벌(ledger/lure-names.json branches)만.
//     · 영어 인용은 한 덩이 6낱말 이하(→ 지문과 8낱말 겹침 불가).
//     · design_intent · solve_procedure 에 정답 번호(①–⑤ · 「정답은」)를 쓰지 않는다(제출 전 노출 금지) · 점수 금지.
//   사용: node scripts/csat/method/m5/overlay/compose-overlay.mjs [--check]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const D = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(D, '../../../../..')
const OUT_DIR = path.join(ROOT, 'docs/csat-learner/method/analysis-overlay')
const NAMES = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/csat/method/ledger/lure-names.json'), 'utf8'))
const BRANCHES = new Set(NAMES.branches)
const CHECK = process.argv.includes('--check')
const ONLY = process.argv.includes('--type') ? process.argv[process.argv.indexOf('--type') + 1] : null

/** 영어 낱말이 끊기지 않고 이어진 가장 긴 덩이(낱말 수). 숫자 · 문장부호 일부는 덩이를 잇는다. */
export function longestEnglishRun(s) {
  let best = 0
  for (const m of String(s ?? '').matchAll(/[A-Za-z][A-Za-z'’-]*(?:[\s,;:.…()"“”]+[A-Za-z][A-Za-z'’-]*)*/g)) {
    const n = m[0].split(/[^A-Za-z'’-]+/).filter(Boolean).length
    if (n > best) best = n
  }
  return best
}
const ANSWER_LEAK = /[①②③④⑤]|정답은|정답 선지|답은 \d|\d\s*번이 답/
const SCORE = /\d+\s*점(?!검)|등급/
const textOk = (s, { leak = false } = {}) => {
  if (typeof s !== 'string' || s.trim().length < 6) return 'empty'
  if (longestEnglishRun(s) > 6) return 'quote>6'
  if (leak && ANSWER_LEAK.test(s)) return 'answer-leak'
  if (SCORE.test(s)) return 'score'
  return null
}

const why = {}
const bump = (k) => (why[k] = (why[k] ?? 0) + 1)
const summary = {}
let stale = 0
for (const f of fs.readdirSync(path.join(D, 'out')).filter((x) => x.endsWith('.json') && (!ONLY || x === `${ONLY}.json`)).sort()) {
  const patch = JSON.parse(fs.readFileSync(path.join(D, 'out', f), 'utf8'))
  const type = patch.type_id
  const src = JSON.parse(fs.readFileSync(path.join(D, 'in', `${type}.json`), 'utf8'))
  const orig = new Map(src.items.map((it) => [it.item_id, it]))
  const entries = []
  const basis = `원장 v2.2 오답 갈래 · 걸음 말로 고침(INBOX 18:15 ⓑ#7) — ${type}`
  for (const p of patch.items ?? []) {
    const o = orig.get(p.item_id)
    if (!o) { bump('unknown-item'); continue }
    // 풀이 의도
    const di = textOk(p.design_intent, { leak: true })
    if (di) bump(`design_intent:${di}`)
    else entries.push({ item_id: p.item_id, field: 'design_intent', value: p.design_intent.trim(), basis })
    // 풀이 순서
    const steps = Array.isArray(p.solve_procedure) ? p.solve_procedure : []
    const bad = steps.length < 2 ? 'few-steps' : steps.map((s) => textOk(s?.step, { leak: true }) ?? (s?.on_fail ? textOk(s.on_fail, { leak: true }) : null)).find(Boolean)
    if (bad) bump(`solve_procedure:${bad}`)
    else entries.push({ item_id: p.item_id, field: 'solve_procedure', value: steps.map((s) => ({ step: s.step.trim(), ...(s.on_fail ? { on_fail: s.on_fail.trim() } : {}) })), basis })
    // 선지 — 오답만 고치고 정답 · verdict 는 원본 그대로
    const byN = new Map((p.choices ?? []).map((c) => [c.n, c]))
    let okAll = Array.isArray(o.choice_analysis) && o.choice_analysis.length > 0
    const next = okAll
      ? o.choice_analysis.map((c) => {
          if (c.verdict !== 'distractor') return c
          const q = byN.get(c.n)
          if (!q) { okAll = false; bump('choice:missing'); return c }
          if (!BRANCHES.has(q.trap)) { okAll = false; bump('choice:trap-not-branch'); return c }
          const e = textOk(q.why_tempting) ?? textOk(q.how_to_reject)
          if (e) { okAll = false; bump(`choice:${e}`); return c }
          return { ...c, trap: q.trap, why_tempting: q.why_tempting.trim(), how_to_reject: q.how_to_reject.trim() }
        })
      : []
    if (okAll) {
      const same = next.every((c, i) => c.n === o.choice_analysis[i].n && c.verdict === o.choice_analysis[i].verdict && c.why_correct === o.choice_analysis[i].why_correct)
      if (same) entries.push({ item_id: p.item_id, field: 'choice_analysis', value: next, basis })
      else bump('choice:verdict-changed')
    }
  }
  // 유형 보고 — 함정 이름을 갈래로(같은 갈래는 합친다)
  const rt = patch.report?.recurring_traps
  if (Array.isArray(rt) && rt.length) {
    const merged = new Map()
    let ok = true
    for (const r of rt) {
      if (!BRANCHES.has(r.trap) || textOk(r.signature)) { ok = false; bump('report:bad'); break }
      const m = merged.get(r.trap)
      if (m) { m.count += Number(r.count) || 0; m.signature += ' ' + r.signature.trim() } else merged.set(r.trap, { trap: r.trap, count: Number(r.count) || 0, signature: r.signature.trim() })
    }
    if (ok) entries.push({ item_id: `type-report:${type}`, field: 'recurring_traps', value: [...merged.values()].sort((a, b) => b.count - a.count), basis })
  }
  const body = JSON.stringify({ version: 'overlay-ledger-v2.2', entries }, null, 1) + '\n'
  const out = path.join(OUT_DIR, `${type}.json`)
  const prev = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : null
  if (prev !== body) { stale++; if (!CHECK) fs.writeFileSync(out, body) }
  summary[type] = entries.length
}
console.log(JSON.stringify({ rows: summary, total: Object.values(summary).reduce((a, b) => a + b, 0), dropped: why, [CHECK ? 'stale' : 'written']: stale }))
if (CHECK && stale) process.exit(1)
