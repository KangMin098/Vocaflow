// apps/web/scripts/csat-traps/review-sample.mts
//
// **오답 함정 표준 계열(S3 H11) — 사람 검수 표본.** 읽기 전용. `csat_dx_option_trap_family` 에서 계열 · 일치 정도별로 고르게
// 선지를 뽑아(고정 씨앗) 사람이 판정할 표(계열을 가린 것)와 대조용 열쇠를 따로 쓴다.
//
//   npx tsx scripts/csat-traps/review-sample.mts --out <폴더> [--n 100] [--seed h11]
//
// 출력: <폴더>/trap-review-sample.md(판정 칸이 빈 표 — 기계 판정은 실지 않는다) · trap-review-sample.key.json(다수값 · 세 판정)
// 뽑는 규칙: 불일치(셋이 다 다름) 10 · 나머지는 계열마다 최소 3개 뒤 계열 크기에 비례, 각 계열 안에서 전원 일치와 2명 일치를 번갈아.
// ⚠️ 표에는 선지 글과 「끌리는 이유」(지문 인용 포함 가능)가 실린다 — 출력 폴더는 저장소 밖(공유 폴더)에 둔다.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { arg, serviceDb } from '../csat-lecture/env.mts'

const out = path.resolve(arg('out') ?? '.')
const N = Number(arg('n', '100'))
const seed = arg('seed', 'h11')!
const h = (s: string) => createHash('md5').update(seed + s).digest('hex')
const db = await serviceDb()

type F = { item_id: string; option_no: number; analysis_version: number; trap_key: string; family: string | null; agreement: string; judge_a: string; judge_b: string; judge_c: string }
const rows: F[] = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('csat_dx_option_trap_family').select('item_id,option_no,analysis_version,trap_key,family,agreement,judge_a,judge_b,judge_c').order('item_id').order('option_no').range(from, from + 999)
  if (error) throw new Error(error.message)
  rows.push(...((data ?? []) as F[]))
  if (!data || data.length < 1000) break
}
const byHash = (a: F, b: F) => h(`${a.item_id}|${a.option_no}`).localeCompare(h(`${b.item_id}|${b.option_no}`))
const picked: F[] = rows.filter((r) => r.agreement === 'none').sort(byHash).slice(0, 10)
const fams = [...new Set(rows.map((r) => r.family).filter((f): f is string => Boolean(f)))].sort()
const rest = N - picked.length
const sizes = Object.fromEntries(fams.map((f) => [f, rows.filter((r) => r.family === f).length]))
const total = Object.values(sizes).reduce((s, v) => s + v, 0)
const quota = Object.fromEntries(fams.map((f) => [f, 3]))
let left = rest - fams.length * 3
// 남은 몫은 계열 크기에 비례(큰 나머지 순)
const shares = fams.map((f) => ({ f, x: (sizes[f] / total) * left }))
for (const s of shares) { quota[s.f] += Math.floor(s.x); left -= Math.floor(s.x) }
for (const s of shares.sort((a, b) => (b.x % 1) - (a.x % 1)).slice(0, Math.max(0, rest - Object.values(quota).reduce((a, b) => a + b, 0)))) quota[s.f] += 1
for (const f of fams) {
  const full = rows.filter((r) => r.family === f && r.agreement === '3of3').sort(byHash)
  const two = rows.filter((r) => r.family === f && r.agreement === '2of3').sort(byHash)
  for (let i = 0; i < quota[f]; i++) { const r = (i % 2 === 0 ? full.shift() ?? two.shift() : two.shift() ?? full.shift()); if (r) picked.push(r) }
}
picked.sort(byHash)

// 선지 글 · 끌리는 이유 · 유형
const ids = [...new Set(picked.map((p) => p.item_id))]
const items = new Map<string, { type_id: string | null; stem: string | null; choices: string[] }>()
const why = new Map<string, string>()
for (let i = 0; i < ids.length; i += 50) {
  const part = ids.slice(i, i + 50)
  const a = await db.from('csat_items').select('id,type_id,stem,choices').in('id', part)
  if (a.error) throw new Error(a.error.message)
  for (const r of a.data ?? []) items.set(r.id as string, { type_id: r.type_id as string | null, stem: r.stem as string | null, choices: ((r.choices as unknown[]) ?? []).map(String) })
  const b = await db.from('csat_item_analyses').select('item_id,version,choice_analysis').in('item_id', part)
  if (b.error) throw new Error(b.error.message)
  for (const r of b.data ?? []) for (const c of (r.choice_analysis as { n?: number; why_tempting?: string }[] | null) ?? []) if (c?.n != null && c.why_tempting) why.set(`${r.item_id}|${c.n}|${r.version}`, c.why_tempting)
}
const cell = (s: string) => s.replace(/\|/g, '/').replace(/\s+/g, ' ').trim()
const lines = [
  '# 오답 함정 표준 계열 — 사람 검수 표본(100선지)',
  '',
  '계열 정의 · 경계 규칙: `_s/trap-families.md`(19계열). 선지마다 「판정」 칸에 계열 코드 하나를 적어 주세요. 기계 판정은 이 표에 싣지 않았습니다(대조용 열쇠는 `trap-review-sample.key.json`).',
  '선지 글만으로 정하기 어려우면 문항 화면(`/csat/item/<문항>`)에서 지문을 함께 보세요. 「끌리는 이유」 는 분석이 적은 설명입니다.',
  '',
  '| # | 문항 | 유형 | 선지 | 선지 글 | 끌리는 이유(분석) | 판정 | 메모 |',
  '|---|---|---|---|---|---|---|---|',
  ...picked.map((p, i) => `| ${i + 1} | ${p.item_id} | ${items.get(p.item_id)?.type_id ?? '?'} | ${p.option_no} | ${cell(items.get(p.item_id)?.choices[p.option_no - 1] ?? '')} | ${cell(why.get(`${p.item_id}|${p.option_no}|${p.analysis_version}`) ?? '')} |  |  |`),
  '',
]
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'trap-review-sample.md'), lines.join('\n'))
fs.writeFileSync(path.join(out, 'trap-review-sample.key.json'), JSON.stringify(picked.map((p, i) => ({ n: i + 1, item_id: p.item_id, option_no: p.option_no, old_trap_key: p.trap_key, family: p.family, agreement: p.agreement, judges: [p.judge_a, p.judge_b, p.judge_c] })), null, 1) + '\n')
const cnt = (f: (p: F) => string) => picked.reduce<Record<string, number>>((m, p) => { const k = f(p); m[k] = (m[k] ?? 0) + 1; return m }, {})
console.log(JSON.stringify({ picked: picked.length, agreement: cnt((p) => p.agreement), family: cnt((p) => p.family ?? '(불일치)') }))
