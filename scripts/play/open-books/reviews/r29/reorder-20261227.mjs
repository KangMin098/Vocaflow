// scripts/play/open-books/reviews/r29/reorder-20261227.mjs
// 29차(2026-12-27 사용자 편성) — 하루 100요청 차례: ① 섬 3 코스 소리 ② 섬 2·3 유닛 맞춤 이야기 ③ 내린 네 권 고침 ④ 구간 다·라 맨 뒤.
// book-order.json 만 바꾼다(대기열 런타임 자료 · DB 0 · TTS 0). 대기열 잠금을 잡고 쓴다. 앞 모습 r29/book-order.before.json.
//   node r29/reorder-20261227.mjs          모의(차례 몫 표만)
//   node r29/reorder-20261227.mjs --commit 적용
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const Q = 'file:///D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue/'
const QDIR = 'D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue'
const { itemRank, applyFront } = await import(Q + 'book-order.mjs')
const { acquireLock } = await import(Q + 'lock.mjs')
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const commit = process.argv.includes('--commit')

const ISL3_PLAN_IDS = JSON.parse(fs.readFileSync(path.join(HERE, '../r28/isl3-audio-plan.json'), 'utf8')) // 키 대조용
const PULLED = ["Gappu Can't Dance", 'Cube Cat, Cone Cat', 'Angry Akku', "Ammachi's Amazing Machines"]
const PULLED_RANK = 2690 // 섬 3(2600대) 뒤 · 다(2700) 앞 자리였던 곳
const DARA_SHIFT = 5000 // 다 2700→7700 · 라 2800→7800 — 낱말 고침(3000)·나머지 책(4000/5000) 뒤, 이야기 벌(10000+) 앞

const lock = commit ? acquireLock() : { ok: true, release() {} }
if (!lock.ok) { console.error('대기열 잠금을 다른 쪽이 쥐고 있다', lock.holder); process.exit(1) }
try {
  const q = JSON.parse(fs.readFileSync(path.join(QDIR, 'queue.json'), 'utf8'))
  const before = JSON.parse(fs.readFileSync(path.join(QDIR, 'book-order.json'), 'utf8'))
  const live = q.items.filter((i) => i.state === 'queued')

  // ① 섬 3 코스 소리: 승인 묶음 7 로 든 38요청 + 섬 3 낱말 9+in 요청(승인 4)
  const isl3Course = live.filter((i) => i.approved_by?.includes('승인 묶음 7')).map((i) => i.id)
  if (isl3Course.length !== 38) throw new Error(`섬 3 새 요청 ${isl3Course.length} ≠ 38`)
  const front = [...isl3Course, '1a8e830ca7d2b4e4', ...(before.front ?? [])]

  const order = structuredClone(before)
  const pulledIds = new Set(live.filter((i) => PULLED.includes(i.title)).map((i) => i.book_id))
  if (pulledIds.size !== 4) throw new Error(`내린 네 권 id ${pulledIds.size}`)
  for (const id of pulledIds) order.ranks[id] = PULLED_RANK
  let shiftedBooks = 0, shiftedKeys = 0
  for (const [id, r] of Object.entries(order.ranks)) if (r >= 2700 && r < 2900) { order.ranks[id] = r + DARA_SHIFT; shiftedBooks++ }
  for (const [k, r] of Object.entries(order.keys ?? {})) if (r >= 2700 && r < 2900) { order.keys[k] = r + DARA_SHIFT; shiftedKeys++ }
  order.front = front
  order.groups = { ...order.groups, pulled4: PULLED_RANK, da80: 2700 + DARA_SHIFT, ra80: 2800 + DARA_SHIFT }
  order.rule = before.rule + '+r29(isl3코스·이야기·내린4·다라맨뒤)'
  order.front_note = '29차(2026-12-27 사용자 편성): 생산 길 맨 앞 = 섬 3 코스 소리 38요청(승인 묶음 7)+섬 3 낱말 1a8e830ca7d2b4e4. 고침 길 맨 앞 = 26차-2 내린 4권 뜻 고침 7문장 그대로.'
  order.made_at = new Date().toISOString()
  delete order.sha
  order.sha = crypto.createHash('sha256').update(JSON.stringify({ ranks: order.ranks, keys: order.keys, front: order.front })).digest('hex')

  // 모의: 차례대로 길별 몫(생산 70·고침 20·시험 10, 나눔 켬)으로 날마다 몇 요청이 어디서 나가나
  const sorted = (o) => applyFront(live.slice().sort((a, b) => itemRank(a, o) - itemRank(b, o) || a.priority - b.priority || String(a.added).localeCompare(String(b.added)) || a.id.localeCompare(b.id)), o)
  const tag = (it, o) => {
    if (isl3Course.includes(it.id) || it.id === '1a8e830ca7d2b4e4') return 'isl3-course'
    const r = itemRank(it, o)
    if (PULLED.includes(it.title)) return 'pulled4'
    return r < 2500 ? 'ga/U' : r < 2600 ? 'isl2' : r < 2700 ? 'isl3-story' : r < 2900 ? 'da/ra' : r < 4000 ? 'nonbook' : r < 7700 ? 'other' : r < 7900 ? 'da/ra' : 'story'
  }
  const sim = (o) => {
    const left = { production: 70, fix: 20, test: 10 }, days = []
    let day = { }, n = 0, d = 0
    for (const it of sorted(o)) {
      if (left[it.lane] <= 0) { const other = Object.keys(left).find((l) => l !== 'test' && it.lane !== 'test' && left[l] > 0); if (other) left[other]--; else { days.push(day); day = {}; d++; Object.assign(left, { production: 70, fix: 20, test: 10 }); left[it.lane]-- } } else left[it.lane]--
      const t = tag(it, o); day[t] = (day[t] ?? 0) + 1; n++
      if (d >= 4) break
    }
    days.push(day)
    return days.slice(0, 4)
  }
  const report = { live: live.length, front: front.length, pulled_books: [...pulledIds], shifted_books: shiftedBooks, shifted_keys: shiftedKeys, before_days: sim(before), after_days: sim(order), order_sha: order.sha }
  console.log(JSON.stringify(report, null, 1))
  if (commit) {
    fs.writeFileSync(path.join(QDIR, 'book-order.json'), JSON.stringify(order, null, 2) + '\n')
    fs.writeFileSync(path.join(HERE, 'reorder-20261227.result.json'), JSON.stringify(report, null, 1) + '\n')
    console.log('적용함')
  }
} finally { lock.release() }
