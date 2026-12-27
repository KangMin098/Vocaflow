// scripts/play/open-books/reviews/r29/todo-gap-clip.mjs
// 29차(12-27 19:45 조율 · 소리는 보낼 JSONL 까지만) — 게시판 §63 한 파일(PLAY_AUDIO_TODO_ISLAND3-6.json) 영어 줄 가운데
// JSONL(한 클립 배치)에도 장부에도 없고 대화형 요청(queued·fix)에만 있는 조각을 한 클립 배치 항목으로 만든다(같은 out 은 하나).
// 원 요청은 조각이 모두 새 한 클립·장부로 덮일 때만 superseded(지우지 않음 · history 남김). 되돌리기: 새 항목을 superseded, 원 요청을 원 state 로.
//   node todo-gap-clip.mjs --todo <PLAY_AUDIO_TODO_ISLAND3-6.json> [--dry]
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const Q = 'D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue'
const imp = (f) => import(pathToFileURL(path.join(Q, f)).href)
const { acquireLock } = await imp('lock.mjs')
const { writeJsonFile } = await imp('queue.mjs')
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const dry = process.argv.includes('--dry')
const todo = JSON.parse(fs.readFileSync(arg('todo'), 'utf8'))
const norm = (t) => String(t).toLowerCase().replace(/[“”"]/g, '').replace(/\s+/g, ' ').trim()
const lock = acquireLock()
if (!lock.ok) { console.error('다른 run 이 돌고 있다 — 멈춤'); process.exit(5) }
try {
  const file = path.join(Q, 'queue.json'), q = JSON.parse(fs.readFileSync(file, 'utf8')), l = JSON.parse(fs.readFileSync(path.join(Q, 'ledger.json'), 'utf8'))
  const clips = Array.isArray(l.clips) ? l.clips : Object.values(l.clips)
  const ledOut = new Set(clips.map((c) => c.out ?? c.path).filter(Boolean)), ledText = new Set(clips.filter((c) => c.text && (c.lang ?? 'en') === 'en').map((c) => norm(c.text)))
  const live = (i) => ['queued', 'sent', 'fix'].includes(i.state)
  const oneOut = new Set(q.items.filter((i) => i.one_clip && live(i)).flatMap((i) => i.segments.map((s) => s.out)))
  const need = new Map() // out → { seg, from }
  for (const t of todo.items) {
    if (t.lang !== 'en') continue
    if (t.paths.some((p) => oneOut.has(p) || ledOut.has(p)) || ledText.has(norm(t.text))) continue
    for (const it of q.items.filter((i) => !i.one_clip && live(i))) for (const s of it.segments) if ((t.paths.includes(s.out) || norm(s.text) === norm(t.text)) && !need.has(s.out) && !oneOut.has(s.out)) need.set(s.out, { s, it })
  }
  const at = new Date().toISOString(), ids = new Set(q.items.map((i) => i.id)), made = []
  for (const { s, it } of need.values()) {
    let id = s.id; for (let k = 2; ids.has(id); k++) id = `${s.id}~${k}`; ids.add(id)
    made.push({ ...it, id, lane: 'batch', one_clip: true, segments: [{ ...s, n: 1, lane: 'batch' }], voices: [s.voice], styles: [s.style], seconds: Math.round((it.seconds / it.segments.length) * 10) / 10, state: 'queued', tries: 0, approved: true, added: at, history: [{ at, event: 'one_clip_split', from: it.id, why: 'todo-gap r29' }] })
  }
  const covered = new Set([...ledOut, ...oneOut, ...made.map((m) => m.segments[0].out)])
  const sup = q.items.filter((i) => !i.one_clip && live(i) && made.some((m) => m.history[0].from === i.id) && i.segments.every((s) => covered.has(s.out) || ledText.has(norm(s.text))))
  const by = made.reduce((a, m) => { a[m.kind] = (a[m.kind] ?? 0) + 1; return a }, {})
  console.log(`새 한 클립 ${made.length} ${JSON.stringify(by)} · 원 요청 superseded ${sup.length}${dry ? ' (dry)' : ''}`)
  if (!dry) {
    for (const i of sup) { i.history.push({ at, event: 'one_clip_split', to: 'todo-gap r29', prev_state: i.state }); i.state = 'superseded' }
    q.items.push(...made); writeJsonFile(file, q)
  }
} finally { lock.release() }
