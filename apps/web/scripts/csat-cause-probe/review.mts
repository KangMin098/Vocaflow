// apps/web/scripts/csat-cause-probe/review.mts
//
// **원인 확인 미니 문항 · 힌트(S4 P) 표본 검수 — 묶음 만들기와 결과 집계.** DB 를 쓰지 않는다(파일만).
//
//   npx tsx scripts/csat-cause-probe/review.mts pack  --dir <_s/cause-evidence 폴더> [--size 40]
//       work/ready-minis.json + work/author-NN.out.json → work/review-NN.json(검수 입력: 미니 문항 · 힌트 + 본 문항 맥락)
//       글 채우기에서 형식이 틀렸거나 「맞지 않음(unfit)」 으로 돌아온 것은 검수에 넣지 않고 수를 출력한다.
//   npx tsx scripts/csat-cause-probe/review.mts agree --dir <_s/cause-evidence 폴더>
//       세 검수자(work/review-NN.<a|b|c>.json)의 판정 → 항목별 통과율 · 다수결 통과율 · Fleiss κ → e2-e3-review.json
//
// 검수 항목 — 미니 문항(E2): unique(정답 유일) · no_leak(본 문항 정답을 흘리지 않음) · single_cause(겨냥 원인 하나)
//            힌트(E3): escalates(단계가 암시 → 명시 순으로 강해짐) · no_early_leak(①~④ 가 답을 흘리지 않음) · no_answer_named(⑤ 도 정답 선지를 말하지 않음)
// 통과 = 그 대상의 세 항목이 모두 참. 최종 통과는 검수자 다수(2명 이상)가 통과로 본 것.
import fs from 'node:fs'
import path from 'node:path'
import { arg, writeJson } from '../csat-lecture/env.mts'

const cmd = process.argv[2]
if (!arg('dir')) throw new Error('--dir 이 필요하다')
const work = path.join(path.resolve(arg('dir')!), 'work')
const MODES = ['OPPOSITE', 'UNSUPPORTED', 'PARTIAL', 'OVER', 'UNDER', 'SWAPPED', 'MISPLACED', 'FORM']
const MINI_KEYS = ['unique', 'no_leak', 'single_cause'] as const
const HINT_KEYS = ['escalates', 'no_early_leak', 'no_answer_named'] as const
type Ctx = { item_id: string; type: string | null; stem: string; passage: string; choices: string[]; answer: number }

function pack() {
  const size = Number(arg('size', '40'))
  const recs: Record<string, unknown>[] = []
  const dropped: Record<string, number> = {}
  const drop = (why: string) => { dropped[why] = (dropped[why] ?? 0) + 1 }
  const modes: Record<string, number> = {}
  for (const r of JSON.parse(fs.readFileSync(path.join(work, 'ready-minis.json'), 'utf8')) as { id: string; kind: string; mini: Record<string, unknown>; item: Ctx }[]) recs.push({ id: r.id, what: 'mini', kind: r.kind, mini: r.mini, item: itemOf(r.item) })
  for (const f of fs.readdirSync(work).filter((x) => /^author-\d+\.json$/.test(x)).sort()) {
    const inp = JSON.parse(fs.readFileSync(path.join(work, f), 'utf8')) as (Ctx & { id: string; task: string; stem: string; target?: Record<string, unknown> })[]
    const outPath = path.join(work, f.replace('.json', '.out.json'))
    if (!fs.existsSync(outPath)) { for (let i = 0; i < inp.length; i++) drop('글 채우기 출력 없음'); continue }
    const outs = new Map((JSON.parse(fs.readFileSync(outPath, 'utf8')) as Record<string, unknown>[]).map((o) => [String(o.id), o]))
    for (const t of inp) {
      const o = outs.get(t.id)
      if (!o) { drop('출력에 없음'); continue }
      if (t.task === 'hints') {
        const steps = (o.steps as { n: number; text: string }[] | undefined) ?? []
        if (steps.length !== 5 || steps.some((s) => typeof s.text !== 'string' || !s.text.trim())) { drop('힌트 형식'); continue }
        recs.push({ id: t.id, what: 'hint', steps: steps.map((s) => ({ n: s.n, text: s.text.trim() })), item: itemOf(t) })
        continue
      }
      const options = o.options as string[] | undefined
      if (t.task === 'mini-contrast') {
        if (typeof o.mode === 'string' && MODES.includes(o.mode)) modes[o.mode] = (modes[o.mode] ?? 0) + 1
        if (o.answer == null) { drop(`대조 — 맞지 않음(unfit)`); continue }
      }
      const ans = Number(o.answer)
      if (!Array.isArray(options) || options.length < 3 || options.length > 4 || !Number.isInteger(ans) || ans < 1 || ans > options.length) { drop(`${t.task} 형식`); continue }
      recs.push({ id: t.id, what: 'mini', kind: t.task.replace('mini-', ''), mini: { stem: t.stem.includes('번 문장') || t.stem.includes('선지') ? miniStem(t) : t.stem, options, answer: ans, target: t.target, ...(o.mode ? { mode: o.mode } : {}) }, item: itemOf(t) })
    }
  }
  for (const f of fs.readdirSync(work).filter((x) => /^review-\d+\.json$/.test(x))) fs.rmSync(path.join(work, f))
  let n = 0
  for (let i = 0; i < recs.length; i += size) { n += 1; writeJson(path.join(work, `review-${String(n).padStart(2, '0')}.json`), recs.slice(i, i + size)) }
  const cnt = recs.reduce<Record<string, number>>((m, r) => { const k = r.what === 'hint' ? 'hint' : `mini-${r.kind}`; m[k] = (m[k] ?? 0) + 1; return m }, {})
  writeJson(path.join(work, 'pack-summary.json'), { to_review: cnt, dropped, contrast_modes: modes, chunks: n })
  console.log(JSON.stringify({ to_review: cnt, dropped, contrast_modes: modes, chunks: n }))
}
function itemOf(c: Record<string, unknown> | Ctx) { const x = c as Ctx; return { item_id: x.item_id, type: x.type, stem: x.stem, passage: x.passage, choices: x.choices, answer: x.answer } }
// 글 채우기 입력의 stem 칸에는 본 문항 발문이 덮여 들어온다(문항 맥락과 이름이 겹침) — 미니 문항 발문은 target 에서 다시 만든다
function miniStem(t: { task: string; target?: Record<string, unknown> }) {
  return t.task === 'mini-sentence' ? `${t.target?.sentence}번 문장의 뜻과 같은 것은?` : `선지 ${t.target?.option} 에서 본문과 어긋나는 부분은?`
}

function agree() {
  const rows: { id: string; what: string; kind: string; v: Record<string, Record<string, boolean>> }[] = []
  for (const f of fs.readdirSync(work).filter((x) => /^review-\d+\.json$/.test(x)).sort()) {
    const inp = JSON.parse(fs.readFileSync(path.join(work, f), 'utf8')) as { id: string; what: string; kind?: string }[]
    const got: Record<string, Map<string, Record<string, unknown>>> = {}
    for (const j of ['a', 'b', 'c']) {
      const p = path.join(work, f.replace('.json', `.${j}.json`))
      if (!fs.existsSync(p)) throw new Error(`${f} ${j}: 검수 출력 없음`)
      const out = JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>[]
      got[j] = new Map(out.map((o) => [String(o.id), o]))
      if (got[j].size !== inp.length) throw new Error(`${f} ${j}: 수 ${got[j].size}≠${inp.length}`)
    }
    for (const r of inp) {
      const keys = r.what === 'hint' ? HINT_KEYS : MINI_KEYS
      const v: Record<string, Record<string, boolean>> = {}
      for (const j of ['a', 'b', 'c']) {
        const o = got[j].get(r.id)
        if (!o || keys.some((k) => typeof o[k] !== 'boolean')) throw new Error(`${f} ${j}: ${r.id} 판정 칸이 빠졌다`)
        v[j] = Object.fromEntries(keys.map((k) => [k, o[k] as boolean]))
      }
      rows.push({ id: r.id, what: r.what, kind: r.what === 'hint' ? 'hint' : String(r.kind), v })
    }
  }
  const fleiss = (vals: boolean[][]) => {
    const n = vals.length
    let Pbar = 0
    let yes = 0
    for (const v of vals) { const t = v.filter(Boolean).length; yes += t; Pbar += (t * t + (3 - t) * (3 - t) - 3) / 6 }
    Pbar /= n
    const p = yes / (3 * n)
    const Pe = p * p + (1 - p) * (1 - p)
    return Pe === 1 ? null : Number(((Pbar - Pe) / (1 - Pe)).toFixed(3))
  }
  const report = (subset: typeof rows, keys: readonly string[]) => {
    const n = subset.length
    const pass = (r: (typeof rows)[number], j: string) => keys.every((k) => r.v[j][k])
    const maj = subset.filter((r) => ['a', 'b', 'c'].filter((j) => pass(r, j)).length >= 2).length
    const all3 = subset.filter((r) => ['a', 'b', 'c'].every((j) => pass(r, j))).length
    return {
      n, pass_majority: maj, pass_majority_rate: n ? Number((maj / n).toFixed(3)) : null, pass_all_three: all3,
      pass_by_judge: Object.fromEntries(['a', 'b', 'c'].map((j) => [j, subset.filter((r) => pass(r, j)).length])),
      pass_kappa: n ? fleiss(subset.map((r) => ['a', 'b', 'c'].map((j) => pass(r, j)))) : null,
      criteria: Object.fromEntries(keys.map((k) => [k, { majority_true: subset.filter((r) => ['a', 'b', 'c'].filter((j) => r.v[j][k]).length >= 2).length, kappa: n ? fleiss(subset.map((r) => ['a', 'b', 'c'].map((j) => r.v[j][k]))) : null }])),
    }
  }
  const minis = rows.filter((r) => r.what === 'mini')
  const out = {
    E2_minis: { all: report(minis, MINI_KEYS), by_kind: Object.fromEntries(['vocab', 'sentence', 'evidence', 'contrast'].map((k) => [k, report(minis.filter((r) => r.kind === k), MINI_KEYS)])) },
    E3_hints: report(rows.filter((r) => r.what === 'hint'), HINT_KEYS),
    failed_majority: rows.filter((r) => ['a', 'b', 'c'].filter((j) => (r.what === 'hint' ? HINT_KEYS : MINI_KEYS).every((k) => r.v[j][k])).length < 2).map((r) => ({ id: r.id, kind: r.kind, v: r.v })),
  }
  writeJson(path.join(work, '..', 'e2-e3-review.json'), out)
  console.log(JSON.stringify({ E2: out.E2_minis.all, E2_by_kind: Object.fromEntries(Object.entries(out.E2_minis.by_kind).map(([k, v]) => [k, `${v.pass_majority}/${v.n}`])), E3: out.E3_hints }))
}

if (cmd === 'pack') pack()
else if (cmd === 'agree') agree()
else throw new Error('pack | agree')
