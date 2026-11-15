// apps/web/scripts/csat-traps/pilot-v2.mts
//
// **오답 함정 표준 계열 개정안(trap-families-2) 소규모 시험.** 읽기 전용(DB 에 쓰지 않는다).
// 정의의 정본: 공유 폴더 `_s/trap-families-v2.md`(pull = 끌리는 까닭 · mode = 틀린 방식).
//
//   npx tsx scripts/csat-traps/pilot-v2.mts sample --out <폴더> [--n 300] [--size 100] [--seed v2]
//       → chunk-NN.json = [{ key, type, stem, passage, choices[5], answer, option_no, why }] · sample-meta.json(1판 판정 · 일치 정도)
//       뽑는 규칙: 1판에서 불일치 30% · 2명 일치 50% · 전원 일치 20%, 그 안에서 (1판 계열 × 문항 유형) 칸을 돌아가며 한 개씩(고르게).
//   npx tsx scripts/csat-traps/pilot-v2.mts agree --dir <폴더>
//       → 세 판정(chunk-NN.<a|b|c>.json = [{key, pull, mode}])의 일치도(쌍별 κ · Fleiss κ) · 혼동 쌍 · 1판 일치 정도별 결과 → agreement.json
//
// ⚠️ 청크에는 기출 지문 · 선지 원문이 실린다 — 출력 폴더는 저장소 밖(공유 폴더)에 둔다.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'

const PULL = ['WORD_OVERLAP', 'WORD_MEANING', 'OUTSIDE', 'TOPIC_FIT', 'DETAIL_TRUE', 'ELEMENT_MIX', 'NUMERIC', 'REF_LINK', 'CONNECTIVE', 'LOCAL_FLOW', 'STRUCTURE', 'GRAMMAR_ATTRACT', 'SPEAKER', 'NO_PULL', 'OTHER']
const MODE = ['OPPOSITE', 'UNSUPPORTED', 'PARTIAL', 'OVER', 'UNDER', 'SWAPPED', 'MISPLACED', 'FORM']
const JUDGES = ['a', 'b', 'c'] as const
const cmd = process.argv[2]

async function sample() {
  const out = path.resolve(arg('out') ?? '.')
  const N = Number(arg('n', '300'))
  const size = Number(arg('size', '100'))
  const seed = arg('seed', 'v2')!
  const h = (s: string) => createHash('md5').update(seed + s).digest('hex')
  const db = await serviceDb()
  type F = { item_id: string; option_no: number; analysis_version: number; family: string | null; agreement: string; judge_a: string; judge_b: string; judge_c: string }
  const rows: F[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('csat_dx_option_trap_family').select('item_id,option_no,analysis_version,family,agreement,judge_a,judge_b,judge_c').order('item_id').order('option_no').range(from, from + 999)
    if (error) throw new Error(error.message)
    rows.push(...((data ?? []) as F[]))
    if (!data || data.length < 1000) break
  }
  const items = new Map<string, { type_id: string | null; stem: string | null; passage: string | null; choices: string[]; answer: number | null }>()
  const ids = [...new Set(rows.map((r) => r.item_id))]
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await db.from('csat_items').select('id,type_id,stem,passage,choices,answer').in('id', ids.slice(i, i + 200))
    if (error) throw new Error(error.message)
    for (const r of data ?? []) items.set(r.id as string, { type_id: r.type_id as string | null, stem: r.stem as string | null, passage: r.passage as string | null, choices: ((r.choices as unknown[]) ?? []).map(String), answer: r.answer as number | null })
  }
  const usable = rows.filter((r) => { const it = items.get(r.item_id); return it?.passage && it.choices.length === 5 && it.answer != null && it.answer !== r.option_no })
  const picked: F[] = []
  const seenItem = new Map<string, number>()
  for (const [agreement, share] of [['none', 0.3], ['2of3', 0.5], ['3of3', 0.2]] as const) {
    const want = Math.round(N * share)
    // (1판 계열 × 유형) 칸마다 해시 순으로 줄을 세우고 칸을 돌아가며 하나씩 — 큰 칸이 표본을 덮지 않게
    const cells = new Map<string, F[]>()
    for (const r of usable.filter((x) => x.agreement === agreement)) {
      const k = `${r.family ?? r.judge_a}|${items.get(r.item_id)!.type_id}`
      cells.set(k, [...(cells.get(k) ?? []), r])
    }
    const lists = [...cells.entries()].sort(([a], [b]) => h(a).localeCompare(h(b))).map(([, v]) => v.sort((a, b) => h(`${a.item_id}|${a.option_no}`).localeCompare(h(`${b.item_id}|${b.option_no}`))))
    let got = 0
    for (let round = 0; got < want && lists.some((l) => l.length); round++) for (const l of lists) {
      if (got >= want) break
      const r = l.shift()
      if (!r) continue
      if ((seenItem.get(r.item_id) ?? 0) >= 1) continue // 한 문항에서 한 선지만
      seenItem.set(r.item_id, 1)
      picked.push(r)
      got += 1
    }
  }
  const anaWhy = new Map<string, string>()
  const pids = [...new Set(picked.map((p) => p.item_id))]
  for (let i = 0; i < pids.length; i += 50) {
    const { data, error } = await db.from('csat_item_analyses').select('item_id,version,choice_analysis').in('item_id', pids.slice(i, i + 50))
    if (error) throw new Error(error.message)
    for (const r of data ?? []) for (const c of (r.choice_analysis as { n?: number; why_tempting?: string }[] | null) ?? []) if (c?.n != null && c.why_tempting) anaWhy.set(`${r.item_id}|${c.n}|${r.version}`, c.why_tempting)
  }
  picked.sort((a, b) => h(`${a.item_id}|${a.option_no}`).localeCompare(h(`${b.item_id}|${b.option_no}`)))
  const recs = picked.map((p) => { const it = items.get(p.item_id)!; const key = `${p.item_id}|${p.option_no}|${p.analysis_version}`; return { key, type: it.type_id ?? '?', stem: it.stem ?? '', passage: it.passage!, choices: it.choices, answer: it.answer!, option_no: p.option_no, why: anaWhy.get(key) ?? '' } })
  fs.mkdirSync(out, { recursive: true })
  let n = 0
  for (let i = 0; i < recs.length; i += size) { n += 1; writeJson(path.join(out, `chunk-${String(n).padStart(2, '0')}.json`), recs.slice(i, i + size)) }
  writeJson(path.join(out, 'sample-meta.json'), picked.map((p) => ({ key: `${p.item_id}|${p.option_no}|${p.analysis_version}`, type: items.get(p.item_id)!.type_id, v1_family: p.family, v1_agreement: p.agreement, v1_judges: [p.judge_a, p.judge_b, p.judge_c] })))
  const cnt = (f: (p: F) => string) => picked.reduce<Record<string, number>>((m, p) => { const k = f(p); m[k] = (m[k] ?? 0) + 1; return m }, {})
  console.log(JSON.stringify({ picked: picked.length, chunks: n, v1_agreement: cnt((p) => p.agreement), types: Object.keys(cnt((p) => items.get(p.item_id)!.type_id ?? '?')).length, v1_family: cnt((p) => p.family ?? '(불일치)') }))
}

function agree() {
  const dir = path.resolve(arg('dir') ?? '.')
  const meta = new Map((JSON.parse(fs.readFileSync(path.join(dir, 'sample-meta.json'), 'utf8')) as { key: string; type: string; v1_agreement: string }[]).map((m) => [m.key, m]))
  type Row = { key: string; pull: Record<string, string>; mode: Record<string, string> }
  const rows: Row[] = []
  for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
    const inp = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as { key: string }[]
    const got: Record<string, Map<string, { pull: string; mode: string }>> = {}
    for (const j of JUDGES) {
      const p = path.join(dir, f.replace('.json', `.${j}.json`))
      if (!fs.existsSync(p)) throw new Error(`${f} ${j}: 출력 없음`)
      const out = JSON.parse(fs.readFileSync(p, 'utf8')) as { key: string; pull: string; mode: string }[]
      const m = new Map(out.map((o) => [o.key, o]))
      if (m.size !== inp.length || out.length !== inp.length) throw new Error(`${f} ${j}: 수 ${out.length}≠${inp.length}`)
      const bad = inp.find((r) => !PULL.includes(m.get(r.key)?.pull ?? '') || !MODE.includes(m.get(r.key)?.mode ?? ''))
      if (bad) throw new Error(`${f} ${j}: 값 ${bad.key}=${JSON.stringify(m.get(bad.key))}`)
      got[j] = m
    }
    for (const r of inp) rows.push({ key: r.key, pull: Object.fromEntries(JUDGES.map((j) => [j, got[j].get(r.key)!.pull])), mode: Object.fromEntries(JUDGES.map((j) => [j, got[j].get(r.key)!.mode])) })
  }
  const stats = (sel: (r: Row) => Record<string, string>, subset: Row[]) => {
    const n = subset.length
    const cats = new Set<string>()
    let Pbar = 0
    const p: Record<string, number> = {}
    const level: Record<string, number> = { '3of3': 0, '2of3': 0, none: 0 }
    const conf: Record<string, number> = {}
    const pair: Record<string, number> = { 'a-b': 0, 'a-c': 0, 'b-c': 0 }
    for (const r of subset) {
      const v = sel(r)
      const c: Record<string, number> = {}
      for (const j of JUDGES) { c[v[j]] = (c[v[j]] ?? 0) + 1; cats.add(v[j]) }
      let s = 0
      for (const k in c) { s += c[k] * c[k]; p[k] = (p[k] ?? 0) + c[k] }
      Pbar += (s - 3) / 6
      const top = Math.max(...Object.values(c))
      level[top === 3 ? '3of3' : top === 2 ? '2of3' : 'none'] += 1
      for (const [x, y] of [['a', 'b'], ['a', 'c'], ['b', 'c']]) { if (v[x] === v[y]) pair[`${x}-${y}`] += 1; else { const k = [v[x], v[y]].sort().join('~'); conf[k] = (conf[k] ?? 0) + 1 } }
    }
    Pbar /= n
    let Pe = 0
    for (const k in p) Pe += (p[k] / (3 * n)) ** 2
    return { n, fleiss_kappa: Number(((Pbar - Pe) / (1 - Pe)).toFixed(4)), pair_agree: Object.fromEntries(Object.entries(pair).map(([k, v]) => [k, Number((v / n).toFixed(3))])), level, confusion_top: Object.entries(conf).sort((x, y) => y[1] - x[1]).slice(0, 12), used: p }
  }
  const byV1 = (a: string) => rows.filter((r) => meta.get(r.key)?.v1_agreement === a)
  const majority = (r: Row) => { const c: Record<string, number> = {}; for (const j of JUDGES) c[r.pull[j]] = (c[r.pull[j]] ?? 0) + 1; const t = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; return t[1] >= 2 ? t[0] : '(불일치)' }
  const perFam: Record<string, { n: number; full: number }> = {}
  for (const r of rows) { const m = majority(r); const e = (perFam[m] ??= { n: 0, full: 0 }); e.n += 1; if (new Set(Object.values(r.pull)).size === 1) e.full += 1 }
  const perType: Record<string, { n: number; full: number }> = {}
  for (const r of rows) { const t = meta.get(r.key)?.type ?? '?'; const e = (perType[t] ??= { n: 0, full: 0 }); e.n += 1; if (new Set(Object.values(r.pull)).size === 1) e.full += 1 }
  const summary = { pull: stats((r) => r.pull, rows), mode: stats((r) => r.mode, rows), pull_by_v1_agreement: { none: stats((r) => r.pull, byV1('none')), '2of3': stats((r) => r.pull, byV1('2of3')), '3of3': stats((r) => r.pull, byV1('3of3')) }, pull_majority: perFam, pull_full_agreement_by_type: perType }
  writeJson(path.join(dir, 'agreement.json'), summary)
  console.log(JSON.stringify(summary))
}

if (cmd === 'sample') await sample()
else if (cmd === 'agree') agree()
else throw new Error('sample | agree')
