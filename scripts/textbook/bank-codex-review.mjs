// scripts/textbook/bank-codex-review.mjs
//
// **은행 검수 청크를 Codex CLI 세션에 넘긴다(F1 §9-2 의 (나)).** 「자동 Codex 리뷰 없음(2026-10-10)」 과 부딪히지 않게
// **검수 드레인 실행으로만** 쓴다 — 코드 리뷰가 아니다. 사람이(또는 작업 세션이) 이 스크립트를 명시적으로 부를 때만 돈다.
// 한 번에 청크 하나 · 역할 하나 · **새 세션 하나**. 세션 이름을 출력 파일의 reviewer_session 으로 쓰게 지시한다.
//
// 기본은 미리보기(무엇을 넘길지 · 명령만 찍는다). --execute 가 있어야 실제로 codex 를 부른다.
// 실행 기록: <청크 폴더>/codex-runs.jsonl 에 한 줄(시각 · 청크 · 역할 · 세션 · 종료 코드 · 걸린 초 · 깨진 문항 수).
//   이 기록은 다시 내보내도 지워지지 않는다(bank-review-export 가 앞 회차를 round-NN/ 으로 옮길 뿐이다).
//
// S27 에서 고친 것 둘:
//   ① **가림판의 격리** — 출제자 1걸음(--step blind)은 `blind/` 폴더를 작업 폴더로 삼아 돈다. 그 폴더에는 가림판만 있고,
//      지시문은 저장소의 다른 파일을 가리키지 않는다(명세를 읽으라고 하지 않는다 — 할 일을 지시문에 다 적는다).
//   ② **깨진 한글** — 시범에서 Codex 가 쓴 16파일 가운데 6파일의 지적문이 전부 `?` 로 저장됐다. 지시에 UTF-8 저장을 못 박고,
//      끝난 뒤 출력의 지적문 · 확인 기록에 한글이 없는 문항이 하나라도 있으면 **그 호출을 실패로** 친다
//      (출력 파일을 `.broken-<시각>.json` 으로 옮긴다 — 다시 돌릴 수 있게 자리를 비운다 · 종료 코드 3).
//
// S34: --persona passage — 지문 관문(bank-passage-gate.mjs 가 낸 passage/chunk-NN.passage.json). 지문 파일만 든 passage/ 폴더가 작업 폴더다.
//   --dir 기본은 scripts/textbook/bank-passage/<실행>. 지시는 passage-gate.ts gatePrompt.
// 실행: pnpm dlx tsx scripts/textbook/bank-codex-review.mjs --run <id> --chunk 01 --persona setter|tutor|passage [--step blind|open] [--session <이름>] [--execute]
//   setter 는 두 걸음: --step blind(blind/chunk-NN.setter.blind.json → .out.json) → bank-review-reveal.mjs → --step open(→ chunk-NN.setter.out.json)
//   codex 실행 파일: 환경 변수 CODEX_BIN(없으면 PATH 의 `codex` — Windows 의 npm 전역 설치는 .cmd 라 실제 codex.exe 경로를 준다).
//   기본 file transport는 stdin을 닫는다. --transport stdin-readonly는 단건 입력/명세를 stdin으로 넘기고 runner만 결과를 저장한다.

import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { createHash } from 'node:crypto'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, brokenReviewItems, flag, readJson, requireRunId } from './_bank.mjs'
import { executeStdinReview, preflightStdin, stdinPrompt } from './_codex-stdin.mjs'

const RUN = requireRunId()
const CHUNK = String(arg('chunk') ?? '').padStart(2, '0')
const PERSONA = arg('persona')
const STEP = arg('step') ?? 'blind'
if (!/^\d{2}$/.test(CHUNK) || !['setter', 'analyst', 'tutor', 'passage'].includes(PERSONA)) {
  console.error('--chunk NN · --persona setter|analyst|tutor|passage 가 필요하다')
  process.exit(2)
}
const PASSAGE = PERSONA === 'passage'
const DIR = path.resolve(arg('dir') ?? (PASSAGE ? `scripts/textbook/bank-passage/${RUN}` : `scripts/textbook/bank-review/${RUN}`))
const BLIND = (PERSONA === 'setter' && STEP === 'blind') || PASSAGE
const input = PASSAGE
  ? path.join(DIR, 'passage', `chunk-${CHUNK}.passage.json`)
  : BLIND
  ? path.join(DIR, 'blind', `chunk-${CHUNK}.setter.blind.json`)
  : path.join(DIR, PERSONA === 'setter' ? `chunk-${CHUNK}.setter.json` : `chunk-${CHUNK}.${PERSONA}.json`)
const output = input.replace(/\.json$/, '.out.json')
const transport = arg('transport') ?? 'file'
if (!['file', 'stdin-readonly'].includes(transport) || (transport === 'stdin-readonly' && PASSAGE)) {
  console.error('--transport file|stdin-readonly (stdin은 단건 은행 K1 전용)')
  process.exit(2)
}
if (!fs.existsSync(input)) {
  console.error(`청크가 없다: ${path.relative(process.cwd(), input)}`)
  process.exit(1)
}
if (PERSONA === 'analyst' && readJson(input).model !== 'codex') {
  console.error('analyst 가 Codex에 배정된 청크만 실행한다(--codex-review 로 새로 내보낸 회차).')
  process.exit(2)
}
if (fs.existsSync(output)) {
  console.error(`이미 채워졌다: ${path.relative(process.cwd(), output)} — 덮지 않는다`)
  process.exit(1)
}
const session = arg('session') ?? `codex-${PERSONA}-${CHUNK}-${randomUUID().slice(0, 8)}` // 출제자 2걸음은 1걸음의 세션 이름을 --session 으로 넘긴다
if (transport === 'stdin-readonly') {
  const specification = BLIND ? '' : fs.readFileSync(new URL('./bank-review/_PROMPT.md', import.meta.url), 'utf8')
  const options = { run: RUN, chunk: CHUNK, persona: PERSONA, step: PERSONA === 'setter' ? STEP : null, session, specification }
  const data = readJson(input)
  preflightStdin({ input: data, manifest: readJson(path.join(DIR, 'manifest.json')), ...options })
  if (!flag('execute')) {
    console.log(`stdin-readonly 미리보기 · ${RUN}/${CHUNK}/${PERSONA} · 세션 ${session} · 실제 호출 0`)
    console.log(stdinPrompt(data, options))
    process.exit(0)
  }
  const result = executeStdinReview({ bin: process.env.CODEX_BIN || 'codex', dir: DIR, inputFile: input, outputFile: output, ...options })
  console.log(`stdin-readonly 종료 ${result.exit} · native 세션 ${result.nativeSession ?? '없음'} · 출력 SHA ${result.outputHash ?? '없음'} · 영수증 ${result.receipt}`)
  if (result.error) console.error(result.error)
  process.exit(result.exit)
}
// 가림 걸음은 blind/ 가 작업 폴더다 — 파일 이름만 말한다. 그 밖의 걸음은 저장소 루트에서 돈다.
const cwd = BLIND ? path.dirname(input) : process.cwd()
const rel = (p) => path.relative(cwd, p)
const UTF8 = [
  '파일은 UTF-8(BOM 없이)로 저장한다. 한글이 `?` 로 바뀌면 그 판정은 버려진다 — 한글이 든 내용을 셸 명령줄의 문자열 인자로 넘겨 쓰지 말고',
  '파일 쓰기 도구(apply_patch)로 직접 쓰거나, 스크립트 파일을 UTF-8 로 만들어 그 스크립트가 쓰게 한다. 저장한 뒤 파일을 다시 읽어 한글이 그대로인지 확인한다.',
].join(' ')
const G = PASSAGE ? await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../packages/library-pipeline/src/textbook/passage-gate.ts')).href) : null
const prompt = PASSAGE
  ? [G.gatePrompt(rel(input), rel(output), session), UTF8].join('\n')
  : BLIND
  ? [
      '너는 영어 독해 문항 검수의 「출제자(setter)」 역할이다. 지금은 첫 걸음 — 정답을 모르는 채로 문항을 푼다.',
      `이 폴더의 파일 하나만 읽는다: ${rel(input)}. 이 폴더 밖의 파일은 열지 않는다(다른 폴더를 찾아보지 않는다).`,
      '문항마다 지문 · 발문 · 선지만 보고 풀어 `blind_answer` 에 고른 번호(1~5 정수)를 적는다. 그 밖의 칸은 고치지 않는다.',
      'type 이 insert(문장 넣기)인 문항은 선지가 없다: payload.remaining 의 문장들 사이 어디에 payload.insert_sentence 가 들어가야 글이 이어지는지 고르고, 그 문장이 remaining[p] 앞(= 앞에서 p번째 문장 바로 뒤)에 들어간다고 보면 `blind_answer` 에 p(1~5 정수)를 적는다.',
      'type 이 vocab_choice(어휘)인 문항도 선지가 없다: payload.sentences 가 지문이고 payload.underlines 다섯(①~⑤ · sentenceIdx 번째 문장의 word)이 밑줄 친 낱말이다. 문맥상 낱말의 쓰임이 적절하지 않은 것의 번호(1~5)를 `blind_answer` 에 적는다.',
      'type 이 grammar_choice(어법)인 문항도 선지가 없다: payload.sentences 가 지문이고 payload.underlines 다섯(①~⑤ · sentenceIdx 번째 문장의 word)이 밑줄 친 낱말이다. 어법상 틀린 것의 번호(1~5)를 `blind_answer` 에 적는다.',
      'type 이 irrelevant(무관한 문장)인 문항도 선지가 없다: payload.intro 가 번호 없는 도입이고 payload.sentences 다섯이 차례로 ①~⑤ 문장이다. 전체 흐름과 관계 없는 문장의 번호(1~5)를 `blind_answer` 에 적는다.',
      `파일 머리의 reviewer_model 은 "codex", reviewer_session 은 "${session}" 으로 적는다.`,
      `결과를 ${rel(output)} 한 파일로만 저장한다(입력과 같은 꼴의 JSON · UTF-8). DB · 네트워크 · 다른 파일 쓰기는 하지 않는다.`,
    ].join('\n')
  : [
      `너는 교재 문항 검수의 「${PERSONA}」 역할 하나만 맡는다. 명세: scripts/textbook/bank-review/_PROMPT.md 를 먼저 읽는다.`,
      `입력 파일 하나만 읽는다: ${rel(input)}. 다른 역할의 파일 · 판정 · 저장소의 다른 파일을 열지 않는다.`,
      '각 문항에 verdict(pass/revise/fail) · findings · checked 를 명세대로 채운다(findings · checked 는 한국어로). 이미 적힌 blind_answer 는 고치지 않는다.',
      `파일 머리의 reviewer_model 은 "codex", reviewer_session 은 "${session}" 으로 적는다.`,
      `결과를 ${rel(output)} 한 파일로만 저장한다. DB · 네트워크 · 다른 파일 쓰기는 하지 않는다.`,
      UTF8,
    ].join('\n')
const bin = process.env.CODEX_BIN || 'codex'
const cmd = [bin, 'exec', '--sandbox', 'workspace-write', ...(BLIND ? ['--skip-git-repo-check'] : []), prompt]

console.log(`청크 ${CHUNK} · 역할 ${PERSONA}${PERSONA === 'setter' ? ' · ' + STEP : ''} · 세션 ${session}`)
console.log(`  작업 폴더 ${path.relative(process.cwd(), cwd) || '.'}\n  입력 ${path.relative(process.cwd(), input)}\n  출력 ${path.relative(process.cwd(), output)}`)
if (!flag('execute')) {
  console.log('\n미리보기다. --execute 를 붙이면 codex 를 부른다.\n--- 넘길 지시 ---\n' + prompt)
  process.exit(0)
}
const t0 = Date.now()
const inputSha256 = createHash('sha256').update(fs.readFileSync(input)).digest('hex')
const r = spawnSync(cmd[0], cmd.slice(1), { stdio: ['ignore', 'inherit', 'inherit'], cwd })
let broken = []
let exit = r.status ?? 1
if (exit === 0 && !fs.existsSync(output)) {
  console.error('CLI exit0이지만 출력이 없다 — 실패로 기록한다.')
  exit = 3
}
if (exit === 0 && (!BLIND || PASSAGE) && fs.existsSync(output)) {
  try {
    // 지문 관문: 확인 기록에 한글이 한 자도 없으면 깨진 출력이다(지적문 규칙과 같다).
    broken = PASSAGE ? (readJson(output).items ?? []).filter((it) => !(it.checked ?? []).some((c) => /[가-힣]/.test(String(c)))).map((it) => it.key) : brokenReviewItems(readJson(output))
  } catch (e) {
    console.error(`출력을 읽지 못했다: ${e.message}`)
    exit = 3
  }
  if (broken.length) {
    const moved = output.replace(/\.json$/, `.broken-${Date.now().toString(36)}.json`)
    fs.renameSync(output, moved)
    console.error(`✗ 지적문 · 확인 기록에 한글이 없는 문항 ${broken.length}개 — 깨진 출력이다. ${path.relative(process.cwd(), moved)} 로 옮겼다. 같은 명령을 다시 돌린다.`)
    exit = 3
  }
}
fs.appendFileSync(
  path.join(DIR, 'codex-runs.jsonl'),
  JSON.stringify({ at: new Date().toISOString(), run: RUN, chunk: CHUNK, persona: PERSONA, step: PERSONA === 'setter' ? STEP : null, ...(PASSAGE ? { gate: 'passage' } : {}), session, exit, input_sha256: inputSha256, output_sha256: fs.existsSync(output) ? createHash('sha256').update(fs.readFileSync(output)).digest('hex') : null, seconds: Math.round((Date.now() - t0) / 1000), broken: broken.length }) + '\n',
)
console.log(`codex 종료 ${exit} · 출력 ${fs.existsSync(output) ? '있음' : '없음'}`)
process.exit(exit)
