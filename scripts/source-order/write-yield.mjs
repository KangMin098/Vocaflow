// scripts/source-order/write-yield.mjs
//
// 집필량 실측 표(지시판 02:16) — write-yield.input.json → 유형 × 학년 「한 권(16문항)에 글 몇 편」 · docs/source-admin/WRITE_YIELD.md 생성
// · 주문 결과 표(source_slot_order_result)에 넣을 행 dry-run 목록(work/write-yield/order-result-rows.json). DB 를 읽지도 쓰지도 않는다.
// 실행: node D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-order/write-yield.mjs [--input <json>]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { BOOK, orderResultRows, yieldTable } from './_write-yield.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../..')
const ai = process.argv.indexOf('--input')
const inputFile = ai > 0 ? path.resolve(process.argv[ai + 1]) : path.join(HERE, 'write-yield.input.json')
const input = JSON.parse(fs.readFileSync(inputFile, 'utf8'))

const table = yieldTable(input)
const { rows, skipped } = orderResultRows(input)
const workDir = path.join(HERE, 'work/write-yield')
fs.mkdirSync(workDir, { recursive: true })
fs.writeFileSync(path.join(workDir, 'order-result-rows.json'), JSON.stringify({ dry_run: true, table: 'source_slot_order_result', rows, skipped }, null, 1) + '\n')

const TYPE_KO = { insert: '넣기', order: '순서', mood: '심경', purpose: '목적', refer: '지칭(짧은)', long_refer: '장문 지칭' }
const GRADE_KO = { g1: '고1', g2: '고2', g3: '고3' }
const pct = (x) => (x == null ? '모름' : `${Math.round(x * 100)}%`)
const cellOf = (r) => (r.rate == null ? '모름' : `${pct(r.rate)} (${r.n})`)
const md = []
md.push('# 집필량 실측 — 한 권에 글 몇 편', '')
md.push(`> 생성: \`scripts/source-order/write-yield.mjs\` · 입력 \`scripts/source-order/write-yield.input.json\`(${input.collected_at}) — **손으로 고치지 않는다**. 숫자를 고칠 곳은 입력 json(행마다 출처)이다.`, '')
md.push('## 셈', '')
md.push(`- 한 권 = ${BOOK}문항. 권당 글 = ceil(${BOOK} ÷ (띠 맞음 × 예비 거름 × K1)).`)
md.push('- 띠 맞음 = W 집필 주문 라운드의 G 띠 판정(잣대 2.1)에서 목표 띠(고1 hak1 · 고2 hak2 · 고3 top)와 같은 비율.')
md.push('- 예비 거름 = 출제 전 자리 반증 거름(00:54 넣기 규격 뒤). 그 전 라운드는 거름 없이 K1 에 들어갔다 → 길 「거름 없음」 = 띠 × 거름 없이 든 K1. 거름 있는 길을 셀 수 있으면 그것을 쓴다.')
md.push('- K1 = 출제 → 검수(analyst · Codex setter · tutor) 통과 비율 — W 주문 글만. 작업 E 설계 글(띠 판정 없음)은 참고 열.')
md.push('- 「모름」 = 기록에서 못 찾음(0 이 아님). 괄호 = 표본 수(편 · 문항).', '')
md.push('## 표', '')
md.push('| 유형 | 학년 | 띠 맞음 | 예비 거름 | K1(거름 뒤) | K1(거름 없음) | K1 참고(E 설계 글) | 길 | 끝까지 | **권당 글** |')
md.push('|---|---|---|---|---|---|---|---|---|---:|')
for (const r of table) {
  const per = r.texts_per_book == null ? '모름' : r.texts_per_book === Infinity ? '∞(띠 맞음 0)' : `**${r.texts_per_book}**`
  md.push(`| ${TYPE_KO[r.type] ?? r.type} | ${GRADE_KO[r.grade] ?? r.grade} | ${cellOf(r.band)} | ${cellOf(r.prefilter)} | ${cellOf(r.k1_after_prefilter)} | ${cellOf(r.k1_no_prefilter)} | ${cellOf(r.k1_e8_reference)} | ${r.path === 'prefilter' ? '거름 있음' : r.path === 'no_prefilter' ? '거름 없음' : '모름'} | ${pct(r.end_rate)} | ${per} |`)
}
md.push('', '## 주의', '')
md.push('- 목적 · 심경 고3 K1 은 R5-D1 권(목적 · 심경 섞임) 결과라 두 유형에 같이 쓴다.')
md.push('- 표본 20 미만 칸은 어림이다. 라운드마다 집필 지시(띠 맞춤 표)가 바뀌어 앞 라운드와 뒤 라운드 띠 맞음이 크게 다르다(예: 고3 목적 r1 0% → r3 100%) — 칸 값은 그 합이다.')
md.push(`- 주문 결과 표 행은 dry-run 목록만 \`scripts/source-order/work/write-yield/order-result-rows.json\`(${rows.length}행 · 띠 단계 · route P4) — 2026-11-23 사용자 승인으로 42행 DB 적재(그 뒤 라운드는 order_id 를 못 찾으면 목록에서 빠진다).`)
for (const n of input.unknown_notes ?? []) md.push(`- ${n}`)
md.push('')
md.push('## 다시 만들기', '', '```', 'node D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-order/write-yield.mjs', '```', '')
fs.writeFileSync(path.join(ROOT, 'docs/source-admin/WRITE_YIELD.md'), md.join('\n') + '\n')

console.log(JSON.stringify({ cells: table.length, known: table.filter((r) => r.texts_per_book != null).length, order_result_rows: rows.length, skipped: skipped.length }))
for (const r of table) console.log(`${r.type}|${r.grade} band ${pct(r.band.rate)}(${r.band.n}) pre ${pct(r.prefilter.rate)}(${r.prefilter.n}) k1a ${pct(r.k1_after_prefilter.rate)}(${r.k1_after_prefilter.n}) k1n ${pct(r.k1_no_prefilter.rate)}(${r.k1_no_prefilter.n}) → ${r.texts_per_book ?? '모름'}`)
