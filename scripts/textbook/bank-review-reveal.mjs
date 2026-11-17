// scripts/textbook/bank-review-reveal.mjs
//
// **은행 검수 ②/④ — 출제자의 두 번째 걸음을 연다.** 가림 답(blind/chunk-NN.setter.blind.out.json)을 받은 문항에 한해
// 정답 · 해설을 붙인 chunk-NN.setter.json 을 만든다. 가림 답은 여기서 **잠긴다**(setter.json 에 적고, 적재가 두 값을 대조한다).
// 가림 답이 빈 문항 · 모델 · 세션이 빈 파일은 열지 않는다(건너뛴 수를 찍는다).
// 재실행 안전: 이미 연 청크(chunk-NN.setter.json)는 덮지 않는다 — 가림 답을 나중에 고칠 수 없게.
//
// 실행: pnpm dlx tsx scripts/textbook/bank-review-reveal.mjs --run <id> [--dir <폴더>]

import fs from 'node:fs'
import path from 'node:path'

import { arg, readJson, requireRunId, writeJson } from './_bank.mjs'

const RUN = requireRunId()
const DIR = path.resolve(arg('dir') ?? `scripts/textbook/bank-review/${RUN}`)
const BLIND = path.join(DIR, 'blind') // 가림판만 든 폴더(S27)
const manifest = readJson(path.join(DIR, 'manifest.json'))
const keyById = new Map()
for (const f of fs.readdirSync(DIR).filter((f) => /^chunk-\d+\.analyst\.json$/.test(f)))
  for (const it of readJson(path.join(DIR, f)).items) keyById.set(it.id, it)

let opened = 0
const skipped = []
for (const f of (fs.existsSync(BLIND) ? fs.readdirSync(BLIND) : []).filter((f) => /^chunk-\d+\.setter\.blind\.out\.json$/.test(f)).sort()) {
  const nn = f.match(/^chunk-(\d+)/)[1]
  const target = path.join(DIR, `chunk-${nn}.setter.json`)
  if (fs.existsSync(target)) {
    skipped.push(`${f}: 이미 열렸다(가림 답이 잠겼다)`)
    continue
  }
  const blind = readJson(path.join(BLIND, f))
  if (!String(blind.reviewer_model ?? '').trim() || !String(blind.reviewer_session ?? '').trim()) {
    skipped.push(`${f}: reviewer_model · reviewer_session 이 비었다`)
    continue
  }
  const items = []
  for (const it of blind.items ?? []) {
    const b = Number(it.blind_answer)
    if (!Number.isInteger(b) || b < 1 || b > 5) {
      skipped.push(`${f}/${it.id}: 가림 답이 없다`)
      continue
    }
    const full = keyById.get(it.id)
    if (!full) {
      skipped.push(`${f}/${it.id}: 원본 청크에 없다`)
      continue
    }
    items.push({ ...full, blind_answer: b, verdict: '', findings: [], checked: [] })
  }
  writeJson(target, { run: RUN, persona: 'setter', step: 2, reviewer_model: blind.reviewer_model, reviewer_session: blind.reviewer_session, items })
  opened += items.length
}
console.log(`${path.relative(process.cwd(), DIR)} — 연 문항 ${opened} / ${manifest.items.length}`)
for (const s of skipped) console.log('  건너뜀 ' + s)
