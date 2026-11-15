// apps/web/scripts/csat-traps/review-v2.mts
//
// **사람 검수 표본(100선지)을 개정안(trap-families-2)으로 대조하기 위한 준비 · 대조.** 읽기 전용(DB 에 쓰지 않는다).
// 표본은 1판 때 뽑은 그대로(`trap-review-sample.key.json`)다 — 선지를 바꾸지 않고 판정 칸만 개정안의 두 칸(pull · mode)으로 바꾼다.
//
//   npx tsx scripts/csat-traps/review-v2.mts prepare --dir <_s 폴더>
//       → trap-review-sample.v2.md(사람이 채울 표: 끌리는 까닭 · 틀린 방식 두 칸) · work/traps-v2-review/chunk-01~02.json(기계 판정 입력 — 아직 판정하지 않는다)
//   npx tsx scripts/csat-traps/review-v2.mts compare --dir <_s 폴더>
//       → 사람 판정(채워진 v2 표)과 기계 세 판정(work/traps-v2-review/chunk-NN.<a|b|c>.json)의 일치: 사람 ↔ 다수값 · 사람 ↔ 판정자별 κ · 불일치 목록
//
// ⚠️ 표 · 청크에는 기출 지문 · 선지 원문이 실린다 — 저장소 밖(공유 폴더)에만 둔다.
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb, writeJson } from '../csat-lecture/env.mts'

const PULL = ['WORD_OVERLAP', 'WORD_MEANING', 'OUTSIDE', 'TOPIC_FIT', 'DETAIL_TRUE', 'ELEMENT_MIX', 'NUMERIC', 'REF_LINK', 'CONNECTIVE', 'LOCAL_FLOW', 'STRUCTURE', 'GRAMMAR_ATTRACT', 'SPEAKER', 'NO_PULL', 'OTHER']
const MODE = ['OPPOSITE', 'UNSUPPORTED', 'PARTIAL', 'OVER', 'UNDER', 'SWAPPED', 'MISPLACED', 'FORM']
const cmd = process.argv[2]
if (!arg('dir')) throw new Error('--dir 이 필요하다')
const dir = path.resolve(arg('dir')!)
const work = path.join(dir, 'work', 'traps-v2-review')
type Key = { n: number; item_id: string; option_no: number }

async function prepare() {
  const keys = JSON.parse(fs.readFileSync(path.join(dir, 'trap-review-sample.key.json'), 'utf8')) as Key[]
  const db = await serviceDb()
  const ids = [...new Set(keys.map((k) => k.item_id))]
  const items = new Map<string, { type_id: string | null; stem: string | null; passage: string | null; choices: string[]; answer: number | null }>()
  const why = new Map<string, string>()
  const ver = new Map<string, number>()
  for (let i = 0; i < ids.length; i += 50) {
    const part = ids.slice(i, i + 50)
    const a = await db.from('csat_items').select('id,type_id,stem,passage,choices,answer').in('id', part)
    if (a.error) throw new Error(a.error.message)
    for (const r of a.data ?? []) items.set(r.id as string, { type_id: r.type_id as string | null, stem: r.stem as string | null, passage: r.passage as string | null, choices: ((r.choices as unknown[]) ?? []).map(String), answer: r.answer as number | null })
    const f = await db.from('csat_dx_option_trap_family').select('item_id,option_no,analysis_version').in('item_id', part)
    if (f.error) throw new Error(f.error.message)
    for (const r of f.data ?? []) ver.set(`${r.item_id}|${r.option_no}`, r.analysis_version as number)
    const b = await db.from('csat_item_analyses').select('item_id,version,choice_analysis').in('item_id', part)
    if (b.error) throw new Error(b.error.message)
    for (const r of b.data ?? []) for (const c of (r.choice_analysis as { n?: number; why_tempting?: string }[] | null) ?? []) if (c?.n != null && c.why_tempting) why.set(`${r.item_id}|${c.n}|${r.version}`, c.why_tempting)
  }
  const cell = (s: string) => s.replace(/\|/g, '/').replace(/\s+/g, ' ').trim()
  const recs = keys.map((k) => { const it = items.get(k.item_id)!; const key = `${k.item_id}|${k.option_no}|${ver.get(`${k.item_id}|${k.option_no}`)}`; return { n: k.n, key, type: it.type_id ?? '?', stem: it.stem ?? '', passage: it.passage ?? '', choices: it.choices, answer: it.answer, option_no: k.option_no, why: why.get(key) ?? '' } })
  const lines = [
    '# 오답 함정 표준 계열 — 사람 검수 표본(100선지 · 개정안 기준)',
    '',
    '정의: `_s/trap-families-v2.md`. 선지마다 두 칸을 적어 주세요 — **까닭**(`pull` · 학습자가 끌리는 까닭 14 + OTHER) · **방식**(`mode` · 틀린 방식 8). 코드 그대로 적습니다(예 `WORD_OVERLAP` · `OPPOSITE`).',
    '선지는 1판 표본과 같은 100개입니다(번호도 같음). 기계 판정은 싣지 않았습니다. 지문은 문항 화면(`/csat/item/<문항>`)에서 함께 보세요. 「끌리는 이유」 는 분석이 적은 설명(참고)입니다.',
    `까닭: ${PULL.join(' · ')}`,
    `방식: ${MODE.join(' · ')}`,
    '',
    '| # | 문항 | 유형 | 정답 | 선지 | 선지 글 | 끌리는 이유(분석) | 까닭 | 방식 | 메모 |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...recs.map((r) => `| ${r.n} | ${r.key.split('|')[0]} | ${r.type} | ${r.answer ?? ''} | ${r.option_no} | ${cell(r.choices[r.option_no - 1] ?? '')} | ${cell(r.why)} |  |  |  |`),
    '',
  ]
  fs.writeFileSync(path.join(dir, 'trap-review-sample.v2.md'), lines.join('\n'))
  fs.mkdirSync(work, { recursive: true })
  for (let i = 0; i < recs.length; i += 50) writeJson(path.join(work, `chunk-${String(i / 50 + 1).padStart(2, '0')}.json`), recs.slice(i, i + 50).map((r) => ({ key: r.key, type: r.type, stem: r.stem, passage: r.passage, choices: r.choices, answer: r.answer, option_no: r.option_no, why: r.why })))
  writeJson(path.join(work, 'index.json'), recs.map((r) => ({ n: r.n, key: r.key })))
  console.log(JSON.stringify({ rows: recs.length, table: 'trap-review-sample.v2.md', chunks: Math.ceil(recs.length / 50), work }))
}

function compare() {
  const index = JSON.parse(fs.readFileSync(path.join(work, 'index.json'), 'utf8')) as { n: number; key: string }[]
  const keyOf = new Map(index.map((x) => [x.n, x.key]))
  const human = new Map<string, { pull: string; mode: string }>()
  let blank = 0
  for (const line of fs.readFileSync(path.join(dir, 'trap-review-sample.v2.md'), 'utf8').split('\n')) {
    const c = line.split('|').map((s) => s.trim())
    if (c.length < 11 || !/^\d+$/.test(c[1])) continue
    const pull = c[8].toUpperCase()
    const mode = c[9].toUpperCase()
    if (!pull) { blank += 1; continue }
    if (!PULL.includes(pull) || (mode && !MODE.includes(mode))) throw new Error(`#${c[1]}: 모르는 코드 ${pull} / ${mode}`)
    human.set(keyOf.get(Number(c[1]))!, { pull, mode })
  }
  const judges: Record<string, Map<string, { pull: string; mode: string }>> = {}
  for (const j of ['a', 'b', 'c']) {
    const m = new Map<string, { pull: string; mode: string }>()
    for (const f of fs.readdirSync(work).filter((x) => new RegExp(`^chunk-\\d+\\.${j}\\.json$`).test(x))) for (const o of JSON.parse(fs.readFileSync(path.join(work, f), 'utf8')) as { key: string; pull: string; mode: string }[]) m.set(o.key, o)
    if (m.size) judges[j] = m
  }
  if (!human.size) throw new Error(`사람 판정이 없다(빈 칸 ${blank})`)
  if (Object.keys(judges).length < 3) throw new Error('기계 세 판정(chunk-NN.<a|b|c>.json)이 아직 없다 — 사람 판정이 온 뒤 같은 입력으로 돌린다')
  const kappa = (x: string[], y: string[]) => {
    let po = 0
    const cx: Record<string, number> = {}
    const cy: Record<string, number> = {}
    x.forEach((v, i) => { if (v === y[i]) po += 1; cx[v] = (cx[v] ?? 0) + 1; cy[y[i]] = (cy[y[i]] ?? 0) + 1 })
    po /= x.length
    let pe = 0
    for (const k in cx) pe += (cx[k] / x.length) * ((cy[k] ?? 0) / x.length)
    return { agree: Number(po.toFixed(3)), kappa: Number(((po - pe) / (1 - pe)).toFixed(3)) }
  }
  const keys = [...human.keys()].filter((k) => ['a', 'b', 'c'].every((j) => judges[j].has(k)))
  const maj = (k: string, f: 'pull' | 'mode') => { const c: Record<string, number> = {}; for (const j of ['a', 'b', 'c']) { const v = judges[j].get(k)![f]; c[v] = (c[v] ?? 0) + 1 } const t = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; return t[1] >= 2 ? t[0] : '(불일치)' }
  const diff = keys.filter((k) => human.get(k)!.pull !== maj(k, 'pull')).map((k) => ({ key: k, human: human.get(k)!.pull, machine: maj(k, 'pull'), judges: ['a', 'b', 'c'].map((j) => judges[j].get(k)!.pull) }))
  const out = {
    compared: keys.length, human_blank: blank,
    pull_human_vs_majority: kappa(keys.map((k) => human.get(k)!.pull), keys.map((k) => maj(k, 'pull'))),
    pull_human_vs_judge: Object.fromEntries(['a', 'b', 'c'].map((j) => [j, kappa(keys.map((k) => human.get(k)!.pull), keys.map((k) => judges[j].get(k)!.pull))])),
    mode_human_vs_majority: kappa(keys.filter((k) => human.get(k)!.mode).map((k) => human.get(k)!.mode), keys.filter((k) => human.get(k)!.mode).map((k) => maj(k, 'mode'))),
    pull_disagreements: diff,
  }
  writeJson(path.join(work, 'human-compare.json'), out)
  console.log(JSON.stringify({ ...out, pull_disagreements: diff.length }))
}

if (cmd === 'prepare') await prepare()
else if (cmd === 'compare') compare()
else throw new Error('prepare | compare')
