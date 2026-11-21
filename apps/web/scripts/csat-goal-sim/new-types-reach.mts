// apps/web/scripts/csat-goal-sim/new-types-reach.mts
//
// 새 유형 권(지칭 long_reference · 어법 grammar_choice · 순서 order_choice · 넣기 insert)이 열릴 때 다시 재는 도구(작업 B · 2026-11-21).
//   출력: 기준별 교재 0칸 수(전 = 열린 권만 · 후 = 열린 권 + 가상 권) · 새로 닿는 칸 · 그 칸이 짚힌 회차 / 실제 약한 회차 / 정확 권이 배정되는 회차(markdown).
//   계산은 src/lib/csat/goal-sim/new-types-reach.ts(칸 대응은 bank.ts 그대로). 모의는 다시 돌리지 않는다 — run.mts 결과 폴더(runs-*.json)를 읽기만 한다.
// **합성 · AI 모형이며 실제 학습자가 아니다.** DB 쓰기 없음.
//   열린 권 읽기(둘 중 하나):
//     --products <json>  bank_product 행 목록({rows:[…]} 또는 […] · id · state · basis · map_task · item_types)
//     --db               개발 DB bank_product 를 SELECT(작업 A open-products.mjs 와 같은 serviceDb · 키는 출력하지 않는다)
//   pnpm --filter web exec tsx scripts/csat-goal-sim/new-types-reach.mts --runs <run.mts 결과 폴더> (--products <json> | --db) \
//     [--assume long_reference:kice3,grammar_choice:kice3,order_choice,insert] [--kice-mean] [--exact-only] [--out <md>]
//   0칸 = 정확 · 이웃 권 모두 없는 독해 칸(B_EMPTY_CELLS 의 뜻) · --exact-only 면 정확 권 없는 칸. 듣기 칸은 교재 길이 없어 세지 않는다(고3 듣기 0칸 5 는 그대로).
//   --assume 의 기준을 빼면 세 기준(g1 · g2 · kice3) 모두. 권이 실제로 열린 뒤에는 --assume 없이 --db 만으로 돌린다.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import type { Basis } from '../../src/lib/csat/map/v5/definition'
import { BASES, demandOf, emptyCells, offersOf, parseAssume, type ProductRow, type SimRound } from '../../src/lib/csat/goal-sim/new-types-reach'

const argv = process.argv
const opt = (k: string): string | null => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : null }
const RUNS = opt('--runs')
if (!RUNS) throw new Error('--runs <run.mts 결과 폴더> 가 필요하다')
const BY_BASIS = !argv.includes('--kice-mean')
const EXACT_ONLY = argv.includes('--exact-only')
const assume = parseAssume(opt('--assume'))

async function loadRows(): Promise<ProductRow[]> {
  const file = opt('--products')
  if (file) { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return (Array.isArray(j) ? j : j.rows) as ProductRow[] }
  if (!argv.includes('--db')) throw new Error('--products <json> 또는 --db 가 필요하다')
  const bankMjs = opt('--bank-mjs') ?? 'D:/workspace/Vocaflow-csat-analysis/scripts/textbook/_bank.mjs'
  const { serviceDb } = await import(pathToFileURL(bankMjs).href)
  const db = await serviceDb()
  const { data, error } = await db.from('bank_product').select('id, state, basis, map_task, item_types').eq('state', 'open')
  if (error) throw new Error(error.message)
  return data as ProductRow[]
}

const CRIT: Record<Basis, string[]> = { g1: ['g1'], g2: ['g2'], kice3: ['g3', 'suneung'] }
const NAME: Record<Basis, string> = { g1: '고1', g2: '고2', kice3: '고3' }
const rows = await loadRows()
const before = offersOf(rows), after = offersOf(rows, assume)
const out: string[] = []
out.push(`열린 권 ${before.length} · 가상 권 ${after.length - before.length}(${assume.map((a) => `${a.type}:${a.basis}`).join(', ') || '없음'}) · 유형 평균표 ${BY_BASIS ? '기준별(CSAT_MAP_CELL_MIX)' : '평가원'} · 모의 ${RUNS}`)
out.push('')
out.push('| 기준 | 독해 0칸 전 → 후 | 새로 닿는 칸 |')
out.push('|---|---|---|')
const detail: string[] = ['| 기준 | 새로 닿는 칸 | 짚힌 회차 | 실제 약함 | 배정(권 · 약함 · 안정 아님) | 전체 회차 |', '|---|---|---:|---:|---:|---:|']
for (const basis of BASES) {
  const e0 = emptyCells(before, basis, BY_BASIS, EXACT_ONLY), e1 = emptyCells(after, basis, BY_BASIS, EXACT_ONLY)
  const opened = e0.filter((c) => !e1.includes(c))
  out.push(`| ${NAME[basis]} | ${e0.length} → **${e1.length}** | ${opened.join(' · ') || '-'} |`)
  const runs = CRIT[basis].flatMap((c) => { const f = path.join(RUNS, `runs-${c}.json`); return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as { result: { rounds: SimRound[] } }[]) : [] })
  const rounds = runs.flatMap((r) => r.result.rounds)
  const d = demandOf(rounds, after, basis, BY_BASIS, EXACT_ONLY)
  for (const c of opened) { const x = d[c] ?? { pointed: 0, weak: 0, assigned: 0 }; detail.push(`| ${NAME[basis]} | ${c} | ${x.pointed} | ${x.weak} | ${x.assigned} | ${rounds.length} |`) }
  console.error(`${NAME[basis]} 남은 0칸(독해): ${e1.join(' · ')}`)
}
out.push('', ...detail)
const md = out.join('\n')
console.log(md)
const OUT = opt('--out')
if (OUT) fs.writeFileSync(OUT, md + '\n')
