// apps/web/scripts/csat-traps/import.mts
//
// **오답 함정 표준 계열(S3 H11) 드레인 — 3단계(import).** 세 판정자의 청크 출력(chunk-NN.<a|b|c>.json)을 검사하고,
// 선지마다 다수값 · 일치 정도를 계산해 일치도(쌍별 κ · Fleiss κ) · 계열 분포 · 혼동 쌍을 낸다.
// `--commit` 이면 개발 DB 새 표 `csat_dx_option_trap_family` 에 upsert 한다(기존 csat_dx_option_trap 은 읽지도 쓰지도 않는다).
//
//   npx tsx scripts/csat-traps/import.mts --dir <드레인 폴더>            (검사 · 일치도만 — DB 에 쓰지 않는다)
//   npx tsx scripts/csat-traps/import.mts --dir <드레인 폴더> --commit
//
// 검사: 청크 · 판정자마다 입력과 같은 키 · 같은 수 · 허용 계열. 하나라도 어긋난 청크는 통째로 건너뛰고 수를 출력한다(빈 값을 넣지 않는다).
// 재실행 안전: (item_id, option_no) 기준 upsert. 결과 요약은 <폴더>/agreement.json.
import fs from 'node:fs'
import path from 'node:path'
import { arg, flag, serviceDb, writeJson } from '../csat-lecture/env.mts'

const FAMS = ['OPPOSITE', 'IRRELEVANT', 'WORD_OVERLAP', 'WORD_MEANING', 'PARTIAL', 'OUTSIDE', 'SCOPE_OVER', 'SCOPE_UNDER', 'ROLE_SWAP', 'CAUSAL_ORDER', 'NUMERIC', 'REF_BREAK', 'CONNECTIVE', 'STRUCTURE', 'CHAIN_BREAK', 'GRAMMAR_ATTRACT', 'SPEAKER', 'LOCAL_FIT', 'OTHER']
const OK = new Set(FAMS)
const JUDGES = ['a', 'b', 'c'] as const
if (!arg('dir')) throw new Error('--dir 이 필요하다')
const dir = path.resolve(arg('dir')!)

type In = { key: string; type: string; trap: string }
type Row = { key: string; type: string; trap: string; a: string; b: string; c: string }
const rows: Row[] = []
let skippedChunks = 0
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
  const inp = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as In[]
  const got: Record<string, Map<string, string>> = {}
  let bad: string | null = null
  for (const j of JUDGES) {
    const p = path.join(dir, f.replace('.json', `.${j}.json`))
    if (!fs.existsSync(p)) { bad = `${j}: 출력 없음`; break }
    const out = JSON.parse(fs.readFileSync(p, 'utf8')) as { key: string; fam: string }[]
    const m = new Map(out.map((o) => [o.key, o.fam]))
    if (out.length !== inp.length || m.size !== inp.length) { bad = `${j}: 수 ${out.length}≠${inp.length}`; break }
    const wrong = inp.find((r) => !OK.has(m.get(r.key) ?? ''))
    if (wrong) { bad = `${j}: 계열 ${wrong.key}=${m.get(wrong.key)}`; break }
    got[j] = m
  }
  if (bad) { console.log(`${f}: 건너뜀 — ${bad}`); skippedChunks += 1; continue }
  for (const r of inp) rows.push({ key: r.key, type: r.type, trap: r.trap, a: got.a.get(r.key)!, b: got.b.get(r.key)!, c: got.c.get(r.key)! })
}

const n = rows.length
const kappa2 = (x: string[], y: string[]) => {
  let po = 0
  const cx: Record<string, number> = {}
  const cy: Record<string, number> = {}
  x.forEach((v, i) => { if (v === y[i]) po += 1; cx[v] = (cx[v] ?? 0) + 1; cy[y[i]] = (cy[y[i]] ?? 0) + 1 })
  po /= x.length
  let pe = 0
  for (const k of FAMS) pe += ((cx[k] ?? 0) / x.length) * ((cy[k] ?? 0) / x.length)
  return { agree: Number(po.toFixed(4)), kappa: Number(((po - pe) / (1 - pe)).toFixed(4)) }
}
const col = (j: 'a' | 'b' | 'c') => rows.map((r) => r[j])
const fleiss = () => {
  const p: Record<string, number> = {}
  let Pbar = 0
  for (const r of rows) {
    const c: Record<string, number> = {}
    for (const j of JUDGES) c[r[j]] = (c[r[j]] ?? 0) + 1
    let s = 0
    for (const k in c) { s += c[k] * c[k]; p[k] = (p[k] ?? 0) + c[k] }
    Pbar += (s - 3) / 6
  }
  Pbar /= n
  let Pe = 0
  for (const k in p) Pe += (p[k] / (3 * n)) ** 2
  return Number(((Pbar - Pe) / (1 - Pe)).toFixed(4))
}
const final = rows.map((r) => {
  const v = [r.a, r.b, r.c]
  const c: Record<string, number> = {}
  for (const x of v) c[x] = (c[x] ?? 0) + 1
  const top = Object.entries(c).sort((x, y) => y[1] - x[1])[0]
  return { ...r, family: top[1] >= 2 ? top[0] : null, agreement: top[1] === 3 ? '3of3' : top[1] === 2 ? '2of3' : 'none' }
})
const count = <T,>(xs: T[], f: (x: T) => string) => xs.reduce<Record<string, number>>((m, x) => { const k = f(x); m[k] = (m[k] ?? 0) + 1; return m }, {})
const confusion: Record<string, number> = {}
for (const r of rows) for (const [x, y] of [[r.a, r.b], [r.a, r.c], [r.b, r.c]]) if (x !== y) { const k = [x, y].sort().join('~'); confusion[k] = (confusion[k] ?? 0) + 1 }
const perFam: Record<string, { n: number; full: number }> = {}
for (const r of final) if (r.family) { const e = (perFam[r.family] ??= { n: 0, full: 0 }); e.n += 1; if (r.agreement === '3of3') e.full += 1 }
const summary = n ? {
  options: n, skipped_chunks: skippedChunks,
  pair: { 'a-b': kappa2(col('a'), col('b')), 'a-c': kappa2(col('a'), col('c')), 'b-c': kappa2(col('b'), col('c')) },
  fleiss_kappa: fleiss(),
  agreement: count(final, (r) => r.agreement),
  family: Object.fromEntries(Object.entries(count(final, (r) => r.family ?? '(불일치)')).sort((x, y) => y[1] - x[1])),
  family_full_agreement: Object.fromEntries(Object.entries(perFam).map(([k, v]) => [k, Number((v.full / v.n).toFixed(3))])),
  confusion_top: Object.entries(confusion).sort((x, y) => y[1] - x[1]).slice(0, 15),
  judge_family: Object.fromEntries(JUDGES.map((j) => [j, count(rows, (r) => r[j])])),
} : { options: 0, skipped_chunks: skippedChunks }
writeJson(path.join(dir, 'agreement.json'), summary)
console.log(JSON.stringify(summary))

if (flag('commit') && n) {
  const db = await serviceDb()
  const payload = final.map((r) => { const [item_id, option_no, ver] = r.key.split('|'); return { item_id, option_no: Number(option_no), analysis_version: Number(ver), trap_key: r.trap, family: r.family, agreement: r.agreement, judge_a: r.a, judge_b: r.b, judge_c: r.c, taxonomy_rev: 'trap-families-1' } })
  for (let i = 0; i < payload.length; i += 500) {
    const { error } = await db.from('csat_dx_option_trap_family').upsert(payload.slice(i, i + 500), { onConflict: 'item_id,option_no' })
    if (error) throw new Error(error.message)
  }
  const { count: c, error } = await db.from('csat_dx_option_trap_family').select('item_id', { count: 'exact', head: true })
  if (error) throw new Error(error.message)
  if (c == null) throw new Error('행 수를 읽지 못했다')
  console.log(JSON.stringify({ committed: payload.length, table_rows: c }))
}
