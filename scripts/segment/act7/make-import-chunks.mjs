// scripts/segment/act7/make-import-chunks.mjs
//
// 7막 시리즈 글 texts.json → act7/v<칸>/import/chunk-01.out.json (write-drain-import 입력).
// slot 은 s7-<시리즈 id>-<편> → source_id original:v<칸>-s7-<시리즈>-<편>. 기존 낮은 칸 lr1..lr10 과 겹치지 않는다.
// 재실행 안전: 매번 texts.json 에서 통째로 다시 쓴다(texts.json 은 읽기만 한다).
// 검수 반영(review_applied)·게이트(pass) 둘 다 참인 글만 싣고, 빠진 수를 출력한다.
//
// 실행: node scripts/segment/act7/make-import-chunks.mjs 2        (칸 번호)
// 적재: pnpm dlx tsx scripts/textbook/write-drain-import.mjs --band <칸> --dir scripts/segment/act7/v<칸>/import \
//         --min-market 0 --no-quiz-floor --track low_rung_reading --slot-prefix s7 [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const rung = Number(process.argv[2])
if (!Number.isInteger(rung) || rung < 0 || rung > 4) throw new Error('칸 번호(0~4)를 준다')

const raw = JSON.parse(fs.readFileSync(path.join(here, `v${rung}`, 'texts.json'), 'utf8'))
const texts = Array.isArray(raw) ? raw : raw.texts
const ok = texts.filter((t) => t.pass && t.review_applied)
const short = (s) => String(s).replace(/^v\d-/, '')
const rows = ok.map((t) => {
  const slot = `s7-${short(t.series)}-${t.episode}`
  return { slot, title: t.title, content: t.body, source_id: `original:v${rung}-${slot}` }
})
const dir = path.join(here, `v${rung}`, 'import')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, 'chunk-01.out.json'), JSON.stringify(rows, null, 2) + '\n')
console.log(`V${rung}: ${rows.length}편 실음 · 빠짐 ${texts.length - rows.length}편(게이트·검수 미반영)`)
