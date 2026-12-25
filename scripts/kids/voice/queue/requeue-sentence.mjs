// scripts/kids/voice/queue/requeue-sentence.mjs
// 뜻이 바뀌는 어긋남(21차 · 예: 「He can sleep.」 → 다른 모델이 「He can't sleep.」)으로 걸린 문장 클립을 다시 만들게 한다.
// ① 장부의 그 클립을 ledger.aside_meaning 으로 옮긴다(지우지 않음 · 파일 그대로) → publish 가 다시 쓰지 않는다.
// ② 그 문장 하나를 고침 길(fix) 요청으로 맨 앞 차례(priority 0)에 넣는다(승인 그대로 · enqueueFixes).
// 잠금(.run.lock)을 잡고 한다. 실행: node scripts/kids/voice/queue/requeue-sentence.mjs <조각 id> <까닭> [--dry]
import { acquireLock } from './lock.mjs'
import { loadConfig } from './config.mjs'
import { LEDGER_FILE, QUEUE_FILE, emptyQueue, enqueueFixes, readJsonFile, writeJsonFile } from './queue.mjs'

const [segId, why] = process.argv.slice(2)
const dry = process.argv.includes('--dry')
if (!segId || !why) { console.error('사용: requeue-sentence.mjs <조각 id> <까닭> [--dry]'); process.exit(2) }
const lock = dry ? { ok: true, release() {} } : acquireLock()
if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'}) — 멈춤`); process.exit(5) }
try {
  const { cfg } = loadConfig()
  const q = readJsonFile(QUEUE_FILE, emptyQueue())
  const ledger = readJsonFile(LEDGER_FILE, { clips: {} })
  const src = q.items.find((i) => i.segments.some((s) => s.id === segId))
  if (!src) throw new Error(`대기열에 그 조각이 없다: ${segId}`)
  const seg = src.segments.find((s) => s.id === segId)
  if (q.items.some((i) => i.state === 'queued' && i.segments.some((s) => s.key === seg.key))) throw new Error('이미 대기 중인 요청에 있다')
  const at = new Date().toISOString()
  const clip = ledger.clips[seg.key]
  const out = { seg: segId, key: seg.key.slice(0, 12), ledger_clip: !!clip, from_request: src.id }
  if (!dry) {
    if (clip) { ledger.aside_meaning ??= {}; ledger.aside_meaning[seg.key] = { ...clip, aside_at: at, why }; delete ledger.clips[seg.key] }
    const r = enqueueFixes(q, [{ ...seg, priority: 0 }], cfg, at)
    const added = q.items.filter((i) => i.state === 'queued' && i.segments.some((s) => s.key === seg.key))
    for (const i of added) { i.approved = true; (i.history ??= []).push({ at, event: 'requeue_meaning', why }) }
    out.added = added.map((i) => i.id)
    out.enqueue = r
    writeJsonFile(QUEUE_FILE, q)
    writeJsonFile(LEDGER_FILE, ledger)
    // 써진 것을 다시 읽어 확인(21차: 한 번 사라졌다)
    const q2 = readJsonFile(QUEUE_FILE, null), l2 = readJsonFile(LEDGER_FILE, null)
    out.verified = !!q2?.items.some((i) => out.added.includes(i.id)) && (!clip || (!!l2?.aside_meaning?.[seg.key] && !l2.clips[seg.key]))
    if (!out.verified) throw new Error(`쓴 뒤 다시 읽으니 없다: ${JSON.stringify(out)}`)
  }
  console.log(JSON.stringify(out))
} finally { lock.release() }
