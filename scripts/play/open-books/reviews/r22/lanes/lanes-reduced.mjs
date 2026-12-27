// 22차 결정: 배치 길 정리 범위 줄임 — 개발 열린 책(+ 오늘 내린 4권)·섬 2·3 유닛 맞춤만 다시 넣고, 나머지는 옆칸에 두고 다시 넣지 않음.
import fs from 'node:fs'
import crypto from 'node:crypto'
const Q = 'file:///D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const { applyLanes, interactiveBaseline, laneDecisions } = await import(Q + 'batch.mjs')
const { retryIds, QUEUE_FILE, LEDGER_FILE, readJsonFile, writeJsonFile, emptyQueue, enqueue } = await import(Q + 'queue.mjs')
const { assemble } = await import(Q + 'assemble.mjs')
const { acquireLock } = await import(Q + 'lock.mjs')
const { loadConfig } = await import(Q + 'config.mjs')
const S = 'C:/Users/kille/AppData/Local/Temp/claude/409945cbfe235030/b5384fb1-8a39-419d-be38-567e22a37b41/scratchpad/r21/'
const eligible = new Set(JSON.parse(fs.readFileSync(S + 'eligible.json', 'utf8')).map((e) => e.book_id))
const commit = process.argv.includes('--commit'), confirm = process.argv[process.argv.indexOf('--confirm-sha') + 1]
const lock = acquireLock(); if (!lock.ok) { console.error('다른 run', lock.holder); process.exit(5) }
try {
  const { cfg } = loadConfig()
  const q = readJsonFile(QUEUE_FILE, emptyQueue()), ledger = readJsonFile(LEDGER_FILE, null)
  const base = interactiveBaseline(q, ['2026-12-23', '2026-12-24'])
  const plan = laneDecisions(q, ledger, { baseline: base.rate, margin: 0.1 }).map((r) => r.lane === 'interactive' && !eligible.has(r.book_id) ? { ...r, requeue: [], scope: 'aside_only' } : { ...r, scope: r.lane === 'interactive' ? 'requeue' : 'batch' })
  const sha = crypto.createHash('sha256').update(JSON.stringify(plan)).digest('hex')
  const rq = plan.reduce((a, r) => a + r.requeue.length, 0)
  const reqs = Math.ceil(rq / cfg.sentences_per_request_max)
  const queuedNow = q.items.filter((i) => i.state === 'queued').length
  const sum = { books: plan.length, requeue_books: plan.filter((r) => r.requeue.length).map((r) => `${r.title} ${r.requeue.length}`), aside_only_books: plan.filter((r) => r.scope === 'aside_only').length, stay_batch: plan.filter((r) => r.lane === 'batch').length, aside_clips: plan.reduce((a, r) => a + r.aside_clips.length, 0), requeue_sentences: rq, requests_est_min: reqs, queued_now: queuedNow, plan_sha: sha }
  console.log(JSON.stringify(sum, null, 1))
  if (!commit) { fs.writeFileSync(S + 'lanes-reduced-22.json', JSON.stringify({ rule: '22차 사용자 결정 — 개발 열린 책·섬2·3 유닛 맞춤만 대화형으로 다시 넣음, 그 밖 대화형 판정 책은 옆칸만', eligible: [...eligible], baseline: base, summary: sum, plan, plan_sha: sha }, null, 1)); }
  else {
    if (confirm !== sha) throw new Error('sha 다름 ' + sha)
    const res = applyLanes(q, ledger, plan, cfg, { at: new Date().toISOString(), assembleFn: assemble, enqueueFn: enqueue, retryFn: retryIds })
    for (const r of plan.filter((x) => x.scope === 'aside_only')) q.book_lanes[r.book_id].scope = 'aside_only_22'
    writeJsonFile(QUEUE_FILE, q); writeJsonFile(LEDGER_FILE, ledger)
    const q2 = readJsonFile(QUEUE_FILE, null)
    console.log(JSON.stringify({ ...res, verified: plan.every((r) => q2.book_lanes?.[r.book_id]?.decided) }))
  }
} finally { lock.release() }
