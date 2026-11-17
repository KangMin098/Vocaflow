// apps/web/scripts/csat-cause-probe/review.mts
//
// **원인 확인 미니 문항 · 힌트(S4 P · 규칙 probe-2) 표본 검수 — 묶음 만들기 · 결과 집계 · 통과분 내보내기.** DB 를 쓰지 않는다(파일만).
//
//   npx tsx scripts/csat-cause-probe/review.mts pack   --dir <_s/cause-evidence 폴더> [--work work2] [--size 40]
//       <work>/ready-minis.json + author-NN.out.json → review-NN.json(검수 입력) · filled.json(채워진 미니 문항 · 힌트 전부 — 표시 포함)
//       글 채우기가 「맞지 않음(unfit)」 으로 돌려준 것 · 형식이 틀린 것은 검수에 넣지 않고 수를 출력한다.
//       [--skip-prefix H] 그 글자로 시작하는 문항(학력평가)은 묶음에서 뺀다 · [--stem-sample] 발문 미니 문항은 문항별 검수 대신
//       묶음 표본(전체의 5% 와 30개 중 큰 쪽 · 문항 id 해시 순)만 검수에 넣는다(S6 §0-3). filled.json 의 stem_sampled 가 표본 표시다.
//   npx tsx scripts/csat-cause-probe/review.mts agree  --dir <…> [--work work2] [--prev e2-e3-review.json]
//       세 검수자(review-NN.<a|b|c>.json) → 묶음(group) · 종류별 통과율 · Fleiss κ → e2-e3-review.v2.json(앞 결과와 나란히)
//   npx tsx scripts/csat-cause-probe/review.mts export --dir <…> [--work work2] --group pilot --to <폴더>
//       그 묶음에서 **세 검수자 모두가 통과로 본 것만** 문항별 파일로 내보낸다(<폴더>/<item_id>.json)
//
// 검수 항목 — 미니 문항: unique(정답 유일) · no_leak(본 문항 정답을 흘리지 않음) · single_cause(겨냥 원인 하나)
//            힌트: escalates(암시 → 명시 순으로 강해짐) · no_early_leak(마지막 앞 단계가 답을 흘리지 않음) · no_answer_named(마지막 단계도 정답을 말하지 않음)
// 통과 = 세 항목이 모두 참. 최종 통과 = **검수자 3명 모두**가 통과로 본 것(S8 §0-1 — 그 전에는 2명 이상).
// 집계의 pass 는 새 관문(3명 모두) · pass_two_of_three 는 옛 관문 값(비교용) · criteria 는 항목별 2명 이상 일치 수 그대로.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { arg, writeJson } from '../csat-lecture/env.mts'
import { trimLeakyHint } from '../../src/lib/csat/cause-probe/build'

const cmd = process.argv[2]
if (!arg('dir')) throw new Error('--dir 이 필요하다')
const root = path.resolve(arg('dir')!)
const work = path.join(root, arg('work', 'work2')!)
const MODES = ['OPPOSITE', 'UNSUPPORTED', 'PARTIAL', 'OVER', 'UNDER', 'SWAPPED', 'MISPLACED', 'FORM']
const RELS = ['logic', 'gist', 'abstract']
const MINI_KEYS = ['unique', 'no_leak', 'single_cause'] as const
const HINT_KEYS = ['escalates', 'no_early_leak', 'no_answer_named'] as const
const KINDS = ['vocab', 'sentence', 'evidence', 'contrast', 'ref', 'stem', 'hint']
type Rec = { id: string; group: string; what: 'mini' | 'hint'; kind: string; mini?: Record<string, unknown>; steps?: { n: number; text: string }[]; flags?: Record<string, unknown>; item: Record<string, unknown> }

function pack() {
  const size = Number(arg('size', '40'))
  const recs: Rec[] = []
  const dropped: Record<string, number> = {}
  const drop = (why: string) => { dropped[why] = (dropped[why] ?? 0) + 1 }
  const skipPrefix = arg('skip-prefix')
  const skipped = (item: Record<string, unknown>) => skipPrefix != null && String(item.item_id).startsWith(skipPrefix)
  for (const r of JSON.parse(fs.readFileSync(path.join(work, 'ready-minis.json'), 'utf8')) as { id: string; group: string; kind: string; mini: Record<string, unknown>; item: Record<string, unknown> }[]) if (skipped(r.item)) drop(`${r.kind} — 제외 접두(${skipPrefix})`); else recs.push({ id: r.id, group: r.group, what: 'mini', kind: r.kind, mini: r.mini, flags: flagsOfReady(r.kind, r.mini), item: r.item })
  for (const f of fs.readdirSync(work).filter((x) => /^author-\d+\.json$/.test(x)).sort()) {
    const inp = JSON.parse(fs.readFileSync(path.join(work, f), 'utf8')) as { id: string; group: string; task: string; mini_stem?: string; target?: Record<string, unknown>; last_step?: number; item: Record<string, unknown> }[]
    const outPath = path.join(work, f.replace('.json', '.out.json'))
    const outs = fs.existsSync(outPath) ? new Map((JSON.parse(fs.readFileSync(outPath, 'utf8')) as Record<string, unknown>[]).map((o) => [String(o.id), o])) : new Map<string, Record<string, unknown>>()
    for (const t of inp) {
      const kind = t.task === 'hints' ? 'hint' : t.task.replace('mini-', '')
      if (skipped(t.item)) { drop(`${kind} — 제외 접두(${skipPrefix})`); continue }
      const o = outs.get(t.id)
      if (!o) { drop(`${kind} — 글 채우기 출력 없음`); continue }
      if (typeof o.unfit === 'string') { drop(`${kind} — 맞지 않음(unfit)`); continue }
      if (kind === 'hint') {
        const steps = (o.steps as { n: number; text: string }[] | undefined) ?? []
        if (steps.length !== t.last_step || steps.some((s) => typeof s.text !== 'string' || !s.text.trim())) { drop('hint — 형식'); continue }
        const relation = typeof o.relation === 'string' && RELS.includes(o.relation) ? o.relation : null
        // probe-4 자동 거르기 — 마지막 단계가 정답 선지를 다시 말하면 검수에 보내기 전에 그 단계를 버린다
        const correct = Array.isArray(t.item.choices) && typeof t.item.answer === 'number' ? String((t.item.choices as unknown[])[t.item.answer - 1] ?? '') : ''
        const trimmed = trimLeakyHint(steps.map((s) => ({ n: s.n, text: s.text.trim() })), correct)
        if (trimmed.trimmedFrom != null) dropped['hint — 마지막 단계 자동 제외(정답 선지와 겹침)'] = (dropped['hint — 마지막 단계 자동 제외(정답 선지와 겹침)'] ?? 0) + 1
        recs.push({ id: t.id, group: t.group, what: 'hint', kind, steps: trimmed.steps, flags: { last_step: trimmed.steps.length, relation: trimmed.trimmedFrom === 5 ? null : relation, ...(trimmed.trimmedFrom != null ? { auto_trimmed_from: trimmed.trimmedFrom } : {}) }, item: t.item })
        continue
      }
      const options = o.options as string[] | undefined
      const ans = Number(o.answer)
      const need = kind === 'ref' ? [3, 3] : kind === 'contrast' ? [2, 3] : [4, 4]
      if (!Array.isArray(options) || options.length < need[0] || options.length > need[1] || !Number.isInteger(ans) || ans < 1 || ans > options.length) { drop(`${kind} — 형식`); continue }
      let stem = t.mini_stem ?? ''
      let target = t.target ?? {}
      let flags: Record<string, unknown> = {}
      if (kind === 'vocab') flags = { depth: o.depth === true }
      if (kind === 'sentence') flags = { grammar: o.grammar === true }
      if (kind === 'contrast') { if (typeof o.mode !== 'string' || !MODES.includes(o.mode)) { drop('contrast — 틀린 방식 값'); continue } flags = { mode: o.mode }; target = { ...target, evidence_sentence: o.evidence_sentence ?? null } }
      if (kind === 'ref') { if (typeof o.expr !== 'string' || !o.expr.trim()) { drop('ref — 표현 없음'); continue } stem = `${o.sentence_index}번 문장의 「${o.expr}」 가 가리키는 것은?`; target = { expr: o.expr, sentence_index: o.sentence_index ?? null, antecedent_sentence_index: o.antecedent_sentence_index ?? null } }
      recs.push({ id: t.id, group: t.group, what: 'mini', kind, mini: { stem, options, answer: ans, target }, flags, item: t.item })
    }
  }
  for (const f of fs.readdirSync(work).filter((x) => /^review-\d+\.json$/.test(x))) fs.rmSync(path.join(work, f))
  // 같은 미니 문항이 두 묶음(same · pilot)에 있으면 한 번만 검수한다
  const uniq = new Map<string, Rec>()
  for (const r of recs) if (!uniq.has(r.id)) uniq.set(r.id, r)
  let list = [...uniq.values()]
  let stemSample: { total: number; sampled: number } | null = null
  if (process.argv.includes('--stem-sample')) {
    // 발문 미니 문항은 규칙이 만든 것(글 채우기 없음) — 묶음 표본만 검수한다. 표본은 id 해시 순(같은 묶음이면 늘 같은 표본)
    const stems = list.filter((r) => r.kind === 'stem')
    const want = Math.min(stems.length, Math.max(30, Math.ceil(stems.length * 0.05)))
    const h = (id: string) => createHash('sha256').update(id).digest('hex')
    const picked = new Set(stems.slice().sort((x, y) => h(x.id).localeCompare(h(y.id))).slice(0, want).map((r) => r.id))
    for (const r of recs) if (r.kind === 'stem') (r as Rec & { stem_sampled?: boolean }).stem_sampled = picked.has(r.id)
    list = list.filter((r) => r.kind !== 'stem' || picked.has(r.id))
    stemSample = { total: stems.length, sampled: picked.size }
  }
  let n = 0
  for (let i = 0; i < list.length; i += size) { n += 1; writeJson(path.join(work, `review-${String(n).padStart(2, '0')}.json`), list.slice(i, i + size).map((r) => ({ id: r.id, what: r.what, kind: r.kind, ...(r.what === 'mini' ? { mini: shownMini(r.mini) } : { steps: r.steps }), item: r.item }))) }
  writeJson(path.join(work, 'filled.json'), recs)
  const cnt = recs.reduce<Record<string, number>>((m, r) => { const k = `${r.group}:${r.kind}`; m[k] = (m[k] ?? 0) + 1; return m }, {})
  writeJson(path.join(work, 'pack-summary.json'), { filled: cnt, dropped, review_records: list.length, chunks: n, stem_sample: stemSample })
  console.log(JSON.stringify({ filled: cnt, dropped, review_records: list.length, chunks: n, stem_sample: stemSample }))
}
// 검수자에게는 **학습자에게 실제로 나가는 것만** 보인다(작업 F · A-1) — 대조의 howToReject(본 문항 해설 메모) · 글 채우기 지시문(want · flag · dictionary · candidates)은
// 적재(load.mts)가 싣지 않는 칸인데, 검수 입력에 남아 있어 「메모가 정답을 말한다」 로 떨어진 대조가 1차 묶음에서 7건 나왔다. filled.json 은 그대로 둔다
const SHOWN_TARGET_KEYS = ['word', 'sentence', 'option', 'optionText', 'expr', 'sentence_index', 'antecedent_sentence_index', 'evidence_sentence', 'polarity', 'demand']
function shownMini(mini: Record<string, unknown> | undefined) {
  if (!mini) return mini
  const t = (mini.target ?? {}) as Record<string, unknown>
  return { ...mini, target: Object.fromEntries(SHOWN_TARGET_KEYS.filter((k) => t[k] != null).map((k) => [k, t[k]])) }
}
function flagsOfReady(kind: string, mini: Record<string, unknown>) { return kind === 'stem' ? { ...(mini.target as Record<string, unknown>) } : {} }

function verdicts() {
  const v = new Map<string, Record<string, Record<string, boolean>>>()
  for (const f of fs.readdirSync(work).filter((x) => /^review-\d+\.json$/.test(x)).sort()) {
    const inp = JSON.parse(fs.readFileSync(path.join(work, f), 'utf8')) as { id: string; what: string }[]
    for (const j of ['a', 'b', 'c']) {
      const p = path.join(work, f.replace('.json', `.${j}.json`))
      if (!fs.existsSync(p)) throw new Error(`${f} ${j}: 검수 출력 없음`)
      const got = new Map((JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>[]).map((o) => [String(o.id), o]))
      for (const r of inp) {
        const keys = r.what === 'hint' ? HINT_KEYS : MINI_KEYS
        const o = got.get(r.id)
        if (!o || keys.some((k) => typeof o[k] !== 'boolean')) throw new Error(`${f} ${j}: ${r.id} 판정 칸이 빠졌다`)
        const e = v.get(r.id) ?? {}
        e[j] = Object.fromEntries(keys.map((k) => [k, o[k] as boolean]))
        v.set(r.id, e)
      }
    }
  }
  return v
}
const passBy = (v: Record<string, Record<string, boolean>>, j: string) => Object.values(v[j]).every(Boolean)
const passCount = (v: Record<string, Record<string, boolean>>) => ['a', 'b', 'c'].filter((j) => passBy(v, j)).length
/** 최종 통과 관문 — 세 검수자 모두 */
const passMajority = (v: Record<string, Record<string, boolean>>) => passCount(v) === 3

function agree() {
  const filled = JSON.parse(fs.readFileSync(path.join(work, 'filled.json'), 'utf8')) as Rec[]
  const index = JSON.parse(fs.readFileSync(path.join(work, 'sample-index.json'), 'utf8')) as { id: string; group: string; kind: string; status: string; reason?: string }[]
  const pack = JSON.parse(fs.readFileSync(path.join(work, 'pack-summary.json'), 'utf8')) as { dropped: Record<string, number> }
  const v = verdicts()
  const fleiss = (vals: boolean[][]) => {
    const n = vals.length
    if (!n) return null
    let Pbar = 0
    let yes = 0
    for (const x of vals) { const t = x.filter(Boolean).length; yes += t; Pbar += (t * t + (3 - t) * (3 - t) - 3) / 6 }
    Pbar /= n
    const p = yes / (3 * n)
    const Pe = p * p + (1 - p) * (1 - p)
    return Pe === 1 ? null : Number(((Pbar - Pe) / (1 - Pe)).toFixed(3))
  }
  const report = (group: string, kind: string) => {
    const sample = index.filter((x) => x.group === group && x.kind === kind)
    const rows = filled.filter((r) => r.group === group && r.kind === kind && v.has(r.id))
    const keys = kind === 'hint' ? HINT_KEYS : MINI_KEYS
    const pass = rows.filter((r) => passMajority(v.get(r.id)!)).length
    return {
      sample: sample.length,
      excluded_by_rule: sample.filter((x) => x.status === 'excluded').length,
      unfit_or_dropped: sample.filter((x) => x.status !== 'excluded').length - rows.length,
      reviewed: rows.length,
      pass, pass_rate_of_reviewed: rows.length ? Number((pass / rows.length).toFixed(3)) : null,
      pass_all_three: rows.filter((r) => ['a', 'b', 'c'].every((j) => passBy(v.get(r.id)!, j))).length,
      pass_two_of_three: rows.filter((r) => passCount(v.get(r.id)!) >= 2).length,
      pass_by_judge: Object.fromEntries(['a', 'b', 'c'].map((j) => [j, rows.filter((r) => passBy(v.get(r.id)!, j)).length])),
      pass_kappa: fleiss(rows.map((r) => ['a', 'b', 'c'].map((j) => passBy(v.get(r.id)!, j)))),
      criteria: Object.fromEntries(keys.map((k) => [k, rows.filter((r) => ['a', 'b', 'c'].filter((j) => v.get(r.id)![j][k]).length >= 2).length])),
    }
  }
  const groups = [...new Set(index.map((x) => x.group))]
  const out: Record<string, unknown> = { rev: arg('rev', 'probe-2'), dropped: pack.dropped }
  for (const g of groups) out[g] = Object.fromEntries(KINDS.filter((k) => index.some((x) => x.group === g && x.kind === k)).map((k) => [k, report(g, k)]))
  out.failed = filled.filter((r) => v.has(r.id) && !passMajority(v.get(r.id)!)).map((r) => ({ id: r.id, group: r.group, kind: r.kind, v: v.get(r.id) }))
  const prevPath = path.join(root, arg('prev', 'e2-e3-review.json')!)
  if (fs.existsSync(prevPath)) {
    const p = JSON.parse(fs.readFileSync(prevPath, 'utf8')) as { E2_minis: { by_kind: Record<string, { n: number; pass_majority: number }> }; E3_hints: { n: number; pass_majority: number } }
    out.previous = { ...Object.fromEntries(Object.entries(p.E2_minis.by_kind).map(([k, x]) => [k, { reviewed: x.n, pass: x.pass_majority }])), hint: { reviewed: p.E3_hints.n, pass: p.E3_hints.pass_majority } }
  }
  writeJson(path.join(root, arg('out', 'e2-e3-review.v2.json')!), out)
  const brief = (g: string) => Object.fromEntries(Object.entries(out[g] as Record<string, { sample: number; excluded_by_rule: number; reviewed: number; pass: number; pass_kappa: number | null }>).map(([k, x]) => [k, `${x.pass}/${x.reviewed} (표본 ${x.sample} · 규칙 제외 ${x.excluded_by_rule}) κ=${x.pass_kappa}`]))
  console.log(JSON.stringify(Object.fromEntries(groups.map((g) => [g, brief(g)]))))
}

function exportPassed() {
  const group = arg('group')
  const to = arg('to')
  if (!group || !to) throw new Error('--group · --to 가 필요하다')
  const filled = (JSON.parse(fs.readFileSync(path.join(work, 'filled.json'), 'utf8')) as Rec[]).filter((r) => r.group === group)
  const v = verdicts()
  const byItem = new Map<string, { item: Record<string, unknown>; minis: unknown[]; hints: unknown | null; not_opened: string[] }>()
  for (const r of filled) {
    const id = String(r.item.item_id)
    const e = byItem.get(id) ?? { item: r.item, minis: [], hints: null, not_opened: [] }
    const ok = v.has(r.id) && passMajority(v.get(r.id)!)
    if (!ok) e.not_opened.push(`${r.kind}(검수 미통과)`)
    else if (r.what === 'hint') e.hints = { steps: r.steps, ...r.flags, review: v.get(r.id) }
    else e.minis.push({ kind: r.kind, ...r.mini, flags: r.flags, review: v.get(r.id) })
    byItem.set(id, e)
  }
  const dir = path.resolve(to)
  fs.mkdirSync(dir, { recursive: true })
  for (const [id, e] of byItem) writeJson(path.join(dir, `${id.replace('#', '-')}.json`), { item_id: id, rev: 'probe-2', ...e })
  console.log(JSON.stringify({ items: byItem.size, minis: [...byItem.values()].reduce((s, e) => s + e.minis.length, 0), hints: [...byItem.values()].filter((e) => e.hints).length, to: dir }))
}

if (cmd === 'pack') pack()
else if (cmd === 'agree') agree()
else if (cmd === 'export') exportPassed()
else throw new Error('pack | agree | export')
