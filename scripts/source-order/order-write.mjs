// scripts/source-order/order-write.mjs
//
// 집필 주문 다리 — order-run --start 가 쓴 WRITE_REQUEST 를 드레인 꼴로 집필 · 되읽기에 넘기고 E8_RESULT 를 만든다.
// 공용 E/G 도구(_h/write 의 e8-* · E8_WORKFLOW · _r/queue.json)는 쓰지 않는다. DB 도 부르지 않는다(파일만).
//   ① --export --group <무리> : work/<무리>/WRITE_REQUEST.json → work/<무리>/write-chunk.json
//        (자리 count 개 · 유형 설계 규칙 · 수준 낱말 수 · 옛 e8 PLAN 의 같은 꼴 예 하나 · article/JUDGE 꼴)
//      + work/<무리>/judge-chunk.json(판정자용 · 정답 · 설계 칸 없음 — 블라인드)
//   ② 집필 · 되읽기는 에이전트 몫: articles/<slot_id>.article.json(옛 e8 article 꼴) · JUDGE.json(쓴 이와 다른 판정자 · 블라인드)
//   ③ --result --group <무리> : 글 + 판정 → work/<무리>/E8_RESULT.json { planned, passed, rate, failures }
//        뒤: order-run --import --id <주문> --group <무리> --e-out scripts/source-order/work --commit
// 재실행 안전: ① 은 같은 요청 → 같은 조각(있으면 덮지 않음, --force 로만) · ③ 은 매번 다시 센다(파일만).

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { assessOrder, buildJudgeChunk, buildWriteChunk } from './_order-write.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const argv = process.argv.slice(2)
const arg = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : null }
const flag = (k) => argv.includes(`--${k}`)
const E_CHUNKS = arg('e-chunks') ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_h/write/chunks'
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(v, null, 2) + '\n') }

const group = arg('group')
if (!group || !/^[a-z0-9-]+$/.test(group)) { console.error('--group <무리> 가 필요하다(work/<무리>)'); process.exit(2) }
const dir = path.join(ROOT, 'scripts/source-order/work', group)

/** 옛 e8 PLAN 에서 같은 수준 · 같은 꼴 자리 하나(읽기만 · 없으면 null). */
function findExample(level, kind) {
  if (!fs.existsSync(E_CHUNKS)) return null
  for (const g of fs.readdirSync(E_CHUNKS).filter((n) => /^e8-\d+$/.test(n)).sort().reverse()) {
    const f = path.join(E_CHUNKS, g, 'PLAN.json')
    if (!fs.existsSync(f)) continue
    const a = (readJson(f).articles ?? []).find((x) => x.level === level && x.target_type === kind && x.order_plan)
    if (a) return a
  }
  return null
}

if (flag('export')) {
  const reqFile = path.join(dir, 'WRITE_REQUEST.json')
  if (!fs.existsSync(reqFile)) { console.error(`요청 파일 없음: ${reqFile} — order-run --start --commit 먼저`); process.exit(2) }
  const req = readJson(reqFile)
  const out = path.join(dir, 'write-chunk.json')
  let chunk
  if (fs.existsSync(out) && !flag('force')) { console.log(`이미 있음(덮지 않음): ${out}`); chunk = readJson(out) }
  else {
    const probe = buildWriteChunk(req)
    chunk = buildWriteChunk(req, { example: findExample(req.level, probe.target_type) })
    writeJson(out, chunk)
  }
  writeJson(path.join(dir, 'judge-chunk.json'), buildJudgeChunk(chunk))
  console.log(JSON.stringify({ mode: 'export', file: path.relative(ROOT, out), count: chunk.count, level: chunk.level, type: chunk.factory_type, words: chunk.rules.words, example: chunk.example?.id ?? null, slots: chunk.slots.map((s) => `${s.slot_id}:${s.assigned_answer}`) }, null, 2))
  console.log(`다음(에이전트): ${path.join(dir, 'articles')}/<slot_id>.article.json 집필 → 다른 판정자가 judge-chunk.json(정답 칸 없음)만 보고 ${path.join(dir, 'JUDGE.json')} → --result`)
} else if (flag('result')) {
  const chunk = readJson(path.join(dir, 'write-chunk.json'))
  const aDir = path.join(dir, 'articles')
  const articles = new Map()
  for (const s of chunk.slots) {
    const f = path.join(aDir, `${s.slot_id}.article.json`)
    articles.set(s.slot_id, fs.existsSync(f) ? readJson(f).article ?? null : null)
  }
  const jf = path.join(dir, 'JUDGE.json')
  const judge = fs.existsSync(jf) ? readJson(jf) : null
  const result = { ...assessOrder(chunk, articles, judge), at: new Date().toISOString(), judge_present: Boolean(judge) }
  writeJson(path.join(dir, 'E8_RESULT.json'), result)
  console.log(JSON.stringify(result, null, 2))
  console.log(`다음: order-run --import --id ${chunk.order_id} --group ${group} --e-out scripts/source-order/work --commit`)
} else {
  console.error('--export 또는 --result 가 필요하다'); process.exit(2)
}
