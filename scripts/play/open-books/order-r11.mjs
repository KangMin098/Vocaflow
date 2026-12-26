// scripts/play/open-books/order-r11.mjs
// 열리는 책 11차(2026-12-24 사용자 승인) — 섬 2 유닛 맞춤 이야기 26편을 책 끝내기 차례 뒤에 붙인다.
//   「차례는 섬 1 후보 22권을 모두 끝낸 뒤에 섬 2 유닛 번호 순으로 붙인다. 책 끝내기 차례에 섞지 않는다.」
//   지금 차례 파일(book-order.json · finish-books-r10)의 다른 값은 그대로 두고 ranks 에 26권만 더한다:
//   차례 = ISL2_BASE(2500) + 섬 2 유닛 번호(1~30) — 섬 1 후보 22권의 차례(0~2024) 뒤 · 책 없는 조각(3000) 앞.
//   책 id = build-unit-fit.mts fixedUuid(이야기 id) 와 같은 고정 uuid.
// 기본은 계획만(쓰기 0): 새 차례 sha 를 낸다. 쓰기: --commit --confirm-sha <새 차례 sha> --backup <파일> — 대기열 잠금 안에서 book-order.json 만 바꾼다.
// 실행: node scripts/play/open-books/order-r11.mjs <passed.json> --queue-dir <실행자 queue 폴더> [--commit --confirm-sha <sha> --backup <file>]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const ISL2_BASE = 2500
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')
/** build-unit-fit.mts fixedUuid 와 같은 식. */
export const fixedUuid = (id) => { const h = Buffer.from(sha(`vocaflow/play/unit-fit/${id}`), 'hex').subarray(0, 16); h[6] = (h[6] & 0x0f) | 0x40; h[8] = (h[8] & 0x3f) | 0x80; const x = h.toString('hex'); return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}` }

/** 지금 차례 + 섬 2 책 차례 → 새 차례 본문(sha 제외). 다른 책의 차례·열쇠·설정은 바꾸지 않는다. */
export function withIsland2(order, stories) {
  const { sha: _old, ...body } = order
  const ranks = { ...body.ranks }
  for (const s of stories) {
    const id = fixedUuid(s.id)
    if (ranks[id] != null) throw new Error(`이미 차례가 있다: ${s.id}`)
    ranks[id] = ISL2_BASE + s.unitNo
  }
  return { ...body, rule: `${body.rule}+isl2-r11`, ranks, groups: { ...(body.groups ?? {}), isl2: ISL2_BASE } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
  const passedFile = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'))
  const queueDir = val('queue-dir')
  if (!passedFile || !queueDir) throw new Error('사용: order-r11.mjs <passed.json> --queue-dir <dir>')
  const orderFile = path.join(queueDir, 'book-order.json')
  const raw = fs.readFileSync(orderFile, 'utf8')
  const cur = JSON.parse(raw)
  const { sha: curSha, ...curBody } = cur
  if (sha(JSON.stringify(curBody)) !== curSha) throw new Error('지금 차례 파일 sha 가 본문과 다르다')
  const stories = JSON.parse(fs.readFileSync(passedFile, 'utf8')).stories
  const body = withIsland2(cur, stories)
  const newSha = sha(JSON.stringify(body))
  const maxIsl1 = Math.max(...Object.values(cur.ranks).filter((r) => r < (cur.nonbook_rank ?? 3000)))
  console.log(JSON.stringify({ from_sha: curSha, to_sha: newSha, rule: body.rule, added: stories.length, isl2_ranks: [ISL2_BASE + Math.min(...stories.map((s) => s.unitNo)), ISL2_BASE + Math.max(...stories.map((s) => s.unitNo))], max_rank_before_nonbook: maxIsl1, nonbook_rank: body.nonbook_rank }, null, 1))
  if (args.includes('--commit')) {
    if (val('confirm-sha') !== newSha) { console.error(`새 차례 sha 가 다르다 — 지금 ${newSha}`); process.exit(2) }
    const backup = val('backup')
    if (!backup) throw new Error('--backup 필요')
    const { acquireLock } = await import(pathToFileURL(path.join(queueDir, 'lock.mjs')).href)
    const { writeJsonFile } = await import(pathToFileURL(path.join(queueDir, 'queue.mjs')).href)
    const lock = acquireLock({ file: path.join(queueDir, '.run.lock') })
    if (!lock.ok) { console.error(`대기열 잠금 사용 중: ${JSON.stringify(lock.holder)}`); process.exit(3) }
    try {
      if (fs.readFileSync(orderFile, 'utf8') !== raw) throw new Error('차례 파일이 계획 뒤 바뀌었다 — 다시 계획')
      fs.writeFileSync(backup, raw)
      writeJsonFile(orderFile, { ...body, sha: newSha })
      console.log(JSON.stringify({ written: true, book_order: orderFile, backup }))
    } finally { lock.release() }
  }
}
