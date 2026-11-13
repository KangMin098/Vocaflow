// scripts/vcb/own-topics/build-payload.mjs
// 읽기 전용 · DB 접속 없음 — run-20261113/chunk-NN.out.json(검수 반영본)을 own_topics_apply(payload jsonb) 입력으로 묶는다.
//   node scripts/vcb/own-topics/build-payload.mjs [--run scripts/vcb/own-topics/run-20261113]
// 출력: <run>/payload.json · <run>/payload.json.sha256 (파일 바이트 그대로의 SHA-256 — 승인 결속용)
// rank 는 그 낱말 안에서의 주제 순서(1=주 주제, 2=부 주제)다. 외부 순위가 아니다.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

export const TOPIC_KEYS = [
  'animals', 'appearance', 'communication', 'culture', 'food-and-drink', 'functions', 'health',
  'homes-and-buildings', 'leisure', 'notions', 'people', 'politics-and-society', 'science-and-technology',
  'sport', 'the-natural-world', 'time-and-space', 'travel', 'work-and-business',
]

export function buildRows(pairs) {
  const allowed = new Set(TOPIC_KEYS)
  const seen = new Set()
  const rows = []
  for (const { input, output } of pairs) {
    if (input.word !== output.word) throw new Error(`순서 불일치: ${input.word} ≠ ${output.word}`)
    const topics = (output.topics ?? []).slice(0, 2)
    topics.forEach((t, i) => {
      if (!allowed.has(t)) throw new Error(`알 수 없는 주제 ${t} (${output.word})`)
      const k = `${output.word}\u0000${t}`
      if (seen.has(k)) return
      seen.add(k)
      rows.push({ word: output.word, category_id: t, rank: i + 1, confidence: output.confidence ?? null })
    })
  }
  rows.sort((a, b) => (a.word < b.word ? -1 : a.word > b.word ? 1 : a.category_id < b.category_id ? -1 : 1))
  return rows
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
if (isMain) {
  const argv = process.argv.slice(2)
  const i = argv.indexOf('--run')
  const dir = i >= 0 ? argv[i + 1] : 'scripts/vcb/own-topics/run-20261113'
  const pairs = []
  for (let k = 0; ; k++) {
    const n = String(k).padStart(2, '0')
    const inF = path.join(dir, `chunk-${n}.json`)
    if (!fs.existsSync(inF)) break
    const input = JSON.parse(fs.readFileSync(inF, 'utf8'))
    const output = JSON.parse(fs.readFileSync(path.join(dir, `chunk-${n}.out.json`), 'utf8'))
    if (input.length !== output.length) throw new Error(`chunk-${n}: 입력 ${input.length} · 출력 ${output.length}`)
    input.forEach((x, j) => pairs.push({ input: x, output: output[j] }))
  }
  const rows = buildRows(pairs)
  const payload = { source: 'vocaflow-own', run: path.basename(dir), words_reviewed: pairs.length, rows }
  const body = JSON.stringify(payload) + '\n'
  const sha = crypto.createHash('sha256').update(body).digest('hex')
  fs.writeFileSync(path.join(dir, 'payload.json'), body)
  fs.writeFileSync(path.join(dir, 'payload.json.sha256'), `${sha}  payload.json\n`)
  const per = {}
  for (const r of rows) per[r.category_id] = (per[r.category_id] ?? 0) + 1
  console.info(JSON.stringify({ words: pairs.length, rows: rows.length, sha256: sha, per_topic: per }))
}
