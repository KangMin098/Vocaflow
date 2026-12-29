// 23차: 22차 결정(섬 2·3 유닛 맞춤 이야기 클립은 대화형으로 다시 넣음) 중 빠졌던 24권 — 12-24 에 배치 길로 정해져 고침이 하루 90 run 에서 건너뛰어지던 책.
// 한 책 한 길(보완 10.2): 그 책 배치 클립은 옆칸(aside_batch · 지우지 않음) → 문장을 대화형 생산 길로 다시 넣음. 이미 대기 중인 고침은 그대로(대화형이 돈다).
// node isl23-to-interactive.mjs [--commit --confirm-sha <sha>]
import fs from 'node:fs'
import crypto from 'node:crypto'
const Q = 'file:///D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const { applyLanes } = await import(Q + 'batch.mjs')
const { retryIds, QUEUE_FILE, LEDGER_FILE, readJsonFile, writeJsonFile, enqueue } = await import(Q + 'queue.mjs')
const { assemble } = await import(Q + 'assemble.mjs')
const { acquireLock } = await import(Q + 'lock.mjs')
const { loadConfig } = await import(Q + 'config.mjs')
const here = new URL('.', import.meta.url)
const prog = JSON.parse(fs.readFileSync(new URL('../narration-progress-isl23.json', here), 'utf8'))
const ids = prog.rows.filter((r) => /배치|batch/.test(JSON.stringify(r.status ?? r.state ?? ''))).map((r) => r.book_id).sort()
const commit = process.argv.includes('--commit'), confirm = process.argv[process.argv.indexOf('--confirm-sha') + 1]
const lock = acquireLock(); if (!lock.ok) { console.error('다른 run', JSON.stringify(lock.holder)); process.exit(5) }
try {
  const { cfg } = loadConfig()
  const q = readJsonFile(QUEUE_FILE, null), ledger = readJsonFile(LEDGER_FILE, null)
  const plan = []
  for (const id of ids) {
    const mine = q.items.filter((i) => i.book_id === id)
    const reqIds = new Set(mine.map((i) => i.id))
    const aside_clips = Object.entries(ledger.clips).filter(([, c]) => c.book_id === id && reqIds.has(c.request)).map(([k]) => k).sort()
    const aside_pages = Object.entries(ledger.pages ?? {}).filter(([k, p]) => k.startsWith(`${id}/`) && (p.requests ?? [p.request]).some((x) => reqIds.has(x))).map(([k]) => k).sort()
    const live = new Set(mine.filter((i) => i.state === 'queued' || i.state === 'sent').flatMap((i) => i.segments.map((s) => s.key)))
    const aside = new Set(aside_clips), seen = new Set(), requeue = []
    for (const it of mine) for (const s of it.segments) { if (seen.has(s.key) || live.has(s.key)) continue; if (ledger.clips[s.key] && !aside.has(s.key)) continue; seen.add(s.key); requeue.push(s.key) }
    const prev = q.book_lanes?.[id] ?? null
    plan.push({ book_id: id, title: mine[0]?.title ?? null, from: prev?.lane ?? null, lane: 'interactive', rate: prev?.rate ?? null, p: prev?.p ?? null, n: prev?.n ?? null, aside_clips, aside_pages, requeue: requeue.sort() })
  }
  const sha = crypto.createHash('sha256').update(JSON.stringify(plan)).digest('hex')
  const rq = plan.reduce((a, r) => a + r.requeue.length, 0)
  const sum = { books: plan.length, aside_clips: plan.reduce((a, r) => a + r.aside_clips.length, 0), aside_pages: plan.reduce((a, r) => a + r.aside_pages.length, 0), requeue_sentences: rq, requests_est: Math.ceil(rq / cfg.sentences_per_request_max), live_fix_kept: q.items.filter((i) => ids.includes(i.book_id) && i.state === 'queued').length, plan_sha: sha }
  console.log(JSON.stringify(sum, null, 1))
  if (!commit) fs.writeFileSync(new URL('./isl23-to-interactive-plan.json', here), JSON.stringify({ rule: '23차 · 22차 결정 범위(섬 2·3 유닛 맞춤)', summary: sum, plan }, null, 1))
  else {
    if (confirm !== sha) throw new Error('sha 다름 ' + sha)
    for (const id of ids) if (q.book_lanes?.[id]) q.book_lanes[id].decided = true
    const res = applyLanes(q, ledger, plan, cfg, { at: new Date().toISOString(), assembleFn: assemble, enqueueFn: enqueue, retryFn: retryIds })
    for (const id of ids) q.book_lanes[id].scope = 'isl23_interactive_23'
    writeJsonFile(QUEUE_FILE, q); writeJsonFile(LEDGER_FILE, ledger)
    const q2 = readJsonFile(QUEUE_FILE, null)
    console.log(JSON.stringify({ ...res, verified: ids.every((id) => q2.book_lanes[id].lane === 'interactive') }))
  }
} finally { lock.release() }
