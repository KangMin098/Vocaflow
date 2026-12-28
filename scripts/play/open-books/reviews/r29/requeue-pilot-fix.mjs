// scripts/play/open-books/reviews/r29/requeue-pilot-fix.mjs
// 29차 — 배치 시범(vf-clip-2026-12-27-35)에서 탈락해 state 'fix' 가 된 한 클립 항목을 다시 queued(다음 JSONL)로 돌리고,
// 그 조각만 담은 대화형 고침 요청(lane fix · queued)은 superseded(지우지 않음). 까닭: 짝 문장은 빠르기 규칙 고침(isWordList)으로 풀렸고,
// 소리는 배치 한 길로만 보낸다(12-27 17:45 · 19:45 조율). 되돌리기: history 의 prev_state 로.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const Q = 'D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue'
const { acquireLock } = await import(pathToFileURL(path.join(Q, 'lock.mjs')).href)
const { writeJsonFile } = await import(pathToFileURL(path.join(Q, 'queue.mjs')).href)
const dry = process.argv.includes('--dry')
const lock = acquireLock(); if (!lock.ok) { console.error('잠김'); process.exit(5) }
try {
  const file = path.join(Q, 'queue.json'), q = JSON.parse(fs.readFileSync(file, 'utf8')), at = new Date().toISOString()
  const back = q.items.filter((i) => i.one_clip && i.state === 'fix')
  const outs = new Set(back.flatMap((i) => i.segments.map((s) => s.out)))
  const fixReq = q.items.filter((i) => !i.one_clip && i.lane === 'fix' && i.state === 'queued' && i.segments.every((s) => outs.has(s.out)))
  console.log(`한 클립 fix → queued ${back.length} · 고침 요청 superseded ${fixReq.length}${dry ? ' (dry)' : ''}`)
  if (!dry) {
    for (const i of back) { i.history.push({ at, event: 'requeue_batch', prev_state: i.state, why: 'r29 빠르기 규칙 고침 · 배치 한 길' }); i.state = 'queued'; i.tries = 0 }
    for (const i of fixReq) { i.history.push({ at, event: 'superseded_by_batch', prev_state: i.state }); i.state = 'superseded' }
    writeJsonFile(file, q)
  }
} finally { lock.release() }
