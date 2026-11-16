// scripts/textbook/bank-codex-review.mjs
//
// **은행 검수 청크를 Codex CLI 세션에 넘긴다(F1 §9-2 의 (나)).** 「자동 Codex 리뷰 없음(2026-10-10)」 과 부딪히지 않게
// **검수 드레인 실행으로만** 쓴다 — 코드 리뷰가 아니다. 사람이(또는 작업 세션이) 이 스크립트를 명시적으로 부를 때만 돈다.
// 한 번에 청크 하나 · 역할 하나 · **새 세션 하나**. 세션 이름을 출력 파일의 reviewer_session 으로 쓰게 지시한다.
//
// 기본은 미리보기(무엇을 넘길지 · 명령만 찍는다). --execute 가 있어야 실제로 codex 를 부른다.
// 실행 기록: <청크 폴더>/codex-runs.jsonl 에 한 줄(시각 · 청크 · 역할 · 세션 · 종료 코드).
//
// 실행: pnpm dlx tsx scripts/textbook/bank-codex-review.mjs --run <id> --chunk 01 --persona setter|tutor [--step blind|open] [--execute]
//   setter 는 두 걸음: --step blind(가림판 → chunk-NN.setter.blind.out.json) → bank-review-reveal.mjs → --step open(→ chunk-NN.setter.out.json)
//   codex 실행 파일: 환경 변수 CODEX_BIN(없으면 PATH 의 `codex`). stdin 은 닫아 둔다(대기 멈춤 방지).

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

import { arg, flag, requireRunId } from './_bank.mjs'

const RUN = requireRunId()
const CHUNK = String(arg('chunk') ?? '').padStart(2, '0')
const PERSONA = arg('persona')
const STEP = arg('step') ?? 'blind'
if (!/^\d{2}$/.test(CHUNK) || !['setter', 'tutor'].includes(PERSONA)) {
  console.error('--chunk NN · --persona setter|tutor 가 필요하다(analyst 는 claude 쪽)')
  process.exit(2)
}
const DIR = path.resolve(arg('dir') ?? `scripts/textbook/bank-review/${RUN}`)
const input =
  PERSONA === 'setter'
    ? path.join(DIR, STEP === 'blind' ? `chunk-${CHUNK}.setter.blind.json` : `chunk-${CHUNK}.setter.json`)
    : path.join(DIR, `chunk-${CHUNK}.${PERSONA}.json`)
const output =
  PERSONA === 'setter' && STEP === 'blind' ? input.replace(/\.json$/, '.out.json') : input.replace(/\.json$/, '.out.json')
if (!fs.existsSync(input)) {
  console.error(`청크가 없다: ${path.relative(process.cwd(), input)}`)
  process.exit(1)
}
if (fs.existsSync(output)) {
  console.error(`이미 채워졌다: ${path.relative(process.cwd(), output)} — 덮지 않는다`)
  process.exit(1)
}
const session = arg('session') ?? `codex-${PERSONA}-${CHUNK}-${randomUUID().slice(0, 8)}` // 출제자 2걸음은 1걸음의 세션 이름을 --session 으로 넘긴다
const prompt = [
  `너는 교재 문항 검수의 「${PERSONA}」 역할 하나만 맡는다. 명세: scripts/textbook/bank-review/_PROMPT.md 를 먼저 읽는다.`,
  `입력 파일 하나만 읽는다: ${path.relative(process.cwd(), input)}. 다른 역할의 파일 · 판정 · 저장소의 다른 파일을 열지 않는다.`,
  PERSONA === 'setter' && STEP === 'blind'
    ? '각 문항을 지문 · 발문 · 선지만 보고 풀어 blind_answer(1~5)를 적는다. 정답을 찾으려 다른 파일을 보지 않는다.'
    : '각 문항에 verdict(pass/revise/fail) · findings · checked 를 명세대로 채운다. 이미 적힌 blind_answer 는 고치지 않는다.',
  `파일 머리의 reviewer_model 은 "codex", reviewer_session 은 "${session}" 으로 적는다.`,
  `결과를 ${path.relative(process.cwd(), output)} 한 파일로만 저장한다. DB · 네트워크 · 다른 파일 쓰기는 하지 않는다.`,
].join('\n')
const bin = process.env.CODEX_BIN || 'codex'
const cmd = [bin, 'exec', '--sandbox', 'workspace-write', prompt]

console.log(`청크 ${CHUNK} · 역할 ${PERSONA}${PERSONA === 'setter' ? ' · ' + STEP : ''} · 세션 ${session}`)
console.log(`  입력 ${path.relative(process.cwd(), input)}\n  출력 ${path.relative(process.cwd(), output)}`)
if (!flag('execute')) {
  console.log('\n미리보기다. --execute 를 붙이면 codex 를 부른다.\n--- 넘길 지시 ---\n' + prompt)
  process.exit(0)
}
const r = spawnSync(cmd[0], cmd.slice(1), { stdio: ['ignore', 'inherit', 'inherit'], cwd: process.cwd() })
fs.appendFileSync(
  path.join(DIR, 'codex-runs.jsonl'),
  JSON.stringify({ at: new Date().toISOString(), run: RUN, chunk: CHUNK, persona: PERSONA, step: STEP, session, exit: r.status }) + '\n',
)
console.log(`codex 종료 ${r.status} · 출력 ${fs.existsSync(output) ? '있음' : '없음'}`)
process.exit(r.status ?? 1)
