// scripts/play/open-books/order-r13.mjs
// 열리는 책 13차 ④ — 섬 2 다시 쓴 4편 + 섬 3 통과 20편을 책 차례(book-order.json)에 붙이는 계획.
//   11차 규칙 그대로 잇는다: 섬 2 = ISL2_BASE(2500) + 섬 2 유닛 번호(이번 2507·2508·2516·2529 — 11차 26권 사이 빈자리).
//   섬 3 = ISL3_BASE(2600) + 섬 3 유닛 번호(2601~2630) — 섬 2 (최대 2530) 뒤 · 책 없는 조각(nonbook_rank 3000) 앞.
//     (3000+유닛 번호로 하면 책 없는 조각 3000 뒤로 밀려 11차 「섬 2 가 책 없는 조각 앞」 규칙과 어긋난다 → 2600.)
//   다른 책의 차례·열쇠·설정은 바꾸지 않는다. 책 id = build-unit-fit.mts fixedUuid(이야기 id).
// 기본은 계획만(쓰기 0): 새 차례 본문을 --out 파일에 쓰고 sha 를 낸다(대기열 폴더의 book-order.json 은 건드리지 않는다).
// 쓰기(승인 뒤): --commit --confirm-sha <새 차례 sha> --backup <파일> — 대기열 잠금 안에서 book-order.json 만 바꾼다.
// 실행: node scripts/play/open-books/order-r13.mjs --isl2 <passed-isl2-rewrite.json> --isl3 <passed-isl3.json> --queue-dir <실행자 queue 폴더> --out <새 차례안.json>
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ISL2_BASE, fixedUuid } from './order-r11.mjs'

export const ISL3_BASE = 2600
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')

export function withR13(order, isl2, isl3, ruleTag = 'isl2isl3-r13') {
  const { sha: _old, ...body } = order
  const ranks = { ...body.ranks }
  const add = (stories, base) => { for (const s of stories) { const id = fixedUuid(s.id); if (ranks[id] != null) throw new Error(`이미 차례가 있다: ${s.id}`); ranks[id] = base + s.unitNo } }
  add(isl2, ISL2_BASE)
  add(isl3, ISL3_BASE)
  const taken = Object.values(ranks).filter((r) => r > ISL2_BASE && r < (body.nonbook_rank ?? 3000))
  if (new Set(taken).size !== taken.length) throw new Error('섬 2·3 차례가 겹친다')
  return { ...body, rule: `${body.rule}+${ruleTag}`, ranks, groups: { ...(body.groups ?? {}), isl3: ISL3_BASE } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null }
  const queueDir = val('queue-dir'), out = val('out')
  // 13차 뒤(섬 3 보류 통과 7편): --isl3-only 면 --isl2 없이 섬 3 만 더하고, --rule-tag 로 rule 꼬리를 바꾼다(없으면 13차 그대로).
  const ISL3_ONLY = args.includes('--isl3-only')
  const RULE_TAG = val('rule-tag') ?? 'isl2isl3-r13'
  if ((!val('isl2') && !ISL3_ONLY) || !val('isl3') || !queueDir || !out) throw new Error('사용: order-r13.mjs --isl2 <json> | --isl3-only, --isl3 <json> --queue-dir <dir> --out <file> [--rule-tag <꼬리>]')
  const orderFile = path.join(queueDir, 'book-order.json')
  const raw = fs.readFileSync(orderFile, 'utf8')
  const cur = JSON.parse(raw)
  const { sha: curSha, ...curBody } = cur
  if (sha(JSON.stringify(curBody)) !== curSha) throw new Error('지금 차례 파일 sha 가 본문과 다르다')
  const isl2 = ISL3_ONLY ? [] : JSON.parse(fs.readFileSync(val('isl2'), 'utf8')).stories
  const isl3 = JSON.parse(fs.readFileSync(val('isl3'), 'utf8')).stories
  const body = withR13(cur, isl2, isl3, RULE_TAG)
  const newSha = sha(JSON.stringify(body))
  fs.writeFileSync(out, JSON.stringify({ ...body, sha: newSha }, null, 1) + '\n')
  console.log(JSON.stringify({ from_sha: curSha, from_file_sha256: sha(raw), to_sha: newSha, rule: body.rule, added: isl2.length + isl3.length, isl2_ranks: isl2.map((s) => ISL2_BASE + s.unitNo), isl3_ranks: ISL3_ONLY ? isl3.map((s) => ISL3_BASE + s.unitNo) : [ISL3_BASE + Math.min(...isl3.map((s) => s.unitNo)), ISL3_BASE + Math.max(...isl3.map((s) => s.unitNo))], nonbook_rank: body.nonbook_rank, out }, null, 1))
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
