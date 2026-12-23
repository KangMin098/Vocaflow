// scripts/play/open-books/order-r8.mjs
// 열리는 책 8차(2026-12-23 사용자 지시) — 대기열 차례: 유닛 1~5 맞춤 이야기 → 어제 넣은 고침 19요청(r7) → 나머지 유닛.
// 러너 차례 = priority → added → id(재고 파일 없을 때). 그래서 priority 만 바꾼다: 유닛 1~5 = -2 · r7 = -1 · 나머지 r8 = 0.
// 길(생산·고침) 몫은 그대로 — 차례는 보내는 순서(429 로 멈추는 날 무엇이 먼저 나가나)만 정한다. TTS·요청 추가 0.
// 기본은 계획만. 쓰기: --commit (대기열 잠금 · 앞 모습 --backup <파일>).
//   node scripts/play/open-books/order-r8.mjs --queue <main>/scripts/kids/voice/queue [--commit --backup <파일>]
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const queueDir = val('queue')
if (!queueDir) throw new Error('--queue 필요')
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const ROOT = path.resolve(HERE, '../../..')

// 책 id → 유닛 번호: 승인된 insert.sql 의 (id, source_id) + 고정본의 unitNo
const sql = fs.readFileSync(path.join(HERE, 'reviews/r8/plan/insert.sql'), 'utf8')
const idOf = new Map([...sql.matchAll(/\('([0-9a-f-]{36})'::uuid, 'manual', 'own-unitfit-([a-z0-9-]+)'/g)].map((m) => [`unit-fit-${m[2]}`, m[1]]))
const passed = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/play/own-stories/unit-fit-passed-20261223.json'), 'utf8')).stories
const unitOfBook = new Map(passed.map((s) => [idOf.get(s.id), s.unitNo]))
if (unitOfBook.size !== 31 || unitOfBook.has(undefined)) throw new Error(`책 id 짝 ${unitOfBook.size}/31`)

const want = (it) => {
  if (it.state !== 'queued') return null
  if (it.round === 'play-open-books-r7') return -1
  if (it.round !== 'play-open-books-r8') return null
  const units = [...new Set(it.segments.map((s) => unitOfBook.get(s.book_id)))]
  if (units.some((u) => u == null)) throw new Error(`r8 항목 ${it.id}: 유닛 모르는 책`)
  return units.every((u) => u <= 5) ? -2 : 0
}

const run = (q) => {
  const changes = []
  for (const it of q.items) {
    const p = want(it)
    if (p != null && it.priority !== p) changes.push({ id: it.id, round: it.round, lane: it.lane, from: it.priority, to: p })
  }
  return changes
}

const qFile = path.join(queueDir, 'queue.json')
if (!args.includes('--commit')) {
  const q = JSON.parse(fs.readFileSync(qFile, 'utf8'))
  const ch = run(q)
  const by = ch.reduce((a, c) => ((a[`${c.round}→${c.to}`] = (a[`${c.round}→${c.to}`] ?? 0) + 1), a), {})
  console.log(JSON.stringify({ plan: true, changes: ch.length, by }))
  process.exit(0)
}
const backup = val('backup')
if (!backup) throw new Error('--backup 필요')
const { acquireLock } = await import(pathToFileURL(path.join(queueDir, 'lock.mjs')).href)
const lock = acquireLock({ file: path.join(queueDir, '.run.lock') })
if (!lock.ok) { console.error(`대기열 잠금 사용 중: ${JSON.stringify(lock.holder)}`); process.exit(3) }
try {
  const raw = fs.readFileSync(qFile, 'utf8')
  fs.writeFileSync(backup, raw)
  const q = JSON.parse(raw)
  const ch = run(q)
  const at = new Date().toISOString()
  for (const c of ch) {
    const it = q.items.find((i) => i.id === c.id)
    it.priority = c.to
    it.history.push({ at, event: 'priority', from: c.from, to: c.to, why: '열리는 책 8차 차례: 유닛 1~5 → r7 고침 → 나머지 유닛(사용자 지시 2026-12-23)' })
  }
  const { writeJsonFile } = await import(pathToFileURL(path.join(queueDir, 'queue.mjs')).href)
  writeJsonFile(qFile, q) // 러너와 같은 형식 · 임시 파일 뒤 바꾸기
  console.log(JSON.stringify({ written: ch.length, backup }))
} finally { lock.release() }
