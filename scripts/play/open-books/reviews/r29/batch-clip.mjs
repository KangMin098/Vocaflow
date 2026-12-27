// scripts/play/open-books/reviews/r29/batch-clip.mjs
// 29차(12-27 17:45 조율) — 코스 소리 배치 길: 클립 하나 = 배치 요청 하나(무음 자르기 없음) · 입력은 JSONL 파일(Files API) · 한 줄 {key, request}.
// key = 조각 id(= 이 도구가 만든 한 클립 항목의 id) → 거두기는 main `cli.mjs batch-collect`(대화형 run 과 같은 finishItem 검증: 받아 적기 ·
// 하나씩 다시 받아 적기 · 크기·높이 · 장부). 검증 탈락 조각은 finishItem 이 고침 길(fix · 대화형 하루 100 의 고침 몫)로 넣는다.
// 말투는 글에 넣지 않고 part 의 speechMetadata.style(batch.mjs batchBody 그대로 · 18차 바로잡음 모양).
//
//   node batch-clip.mjs convert [--dry]
//       승인된 대기 코스 요청(조각 id 가 phonics-island- · word-island- 로 시작) → 조각마다 한 클립 항목(lane 'batch' · 대화형 pickToday 는 고르지 않음).
//       원 요청은 state 'superseded'(지우지 않음 · history 에 one_clip_split). 되돌리기: 한 클립 항목 중 queued 인 것을 superseded 로, 원 요청을 queued 로.
//   node batch-clip.mjs submit --words N --sentences M [--lines 200] [--dry]     (실제는 VOICE_GEN_APPROVED=1)
//       한 클립 항목에서 낱말(kind word) N · 문장(course_sentence) M 을 골라 작업 하나에 --lines 줄씩 보낸다. 섬 3 먼저(조각 id 차례).
//       하루 상한 5달러(배치 값 어림 · q.batches[].est_dollars 합) — 넘으면 보내지 않고 멈춘다.
// 쓰는 것: main queue.json 하나(잠금 안). 열쇠는 헤더로만 · 출력 안 함.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const Q = 'D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue'
const imp = (f) => import(pathToFileURL(path.join(Q, f)).href)
const { loadConfig } = await imp('config.mjs')
const { acquireLock } = await imp('lock.mjs')
const { API, batchBody, batchEstimate } = await imp('batch.mjs')
const { writeJsonFile, quotaDay, day } = await imp('queue.mjs')
const { loadKey } = await import(pathToFileURL('D:/workspace/projects/vocaflow/main/scripts/kids/voice/gemini-tts.mjs').href)

const cmd = process.argv[2]
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const dry = process.argv.includes('--dry')
const DAILY_MAX_DOLLARS = 5
const { cfg } = loadConfig()
const file = path.join(Q, 'queue.json')
const COURSE = /^(phonics-island|word-island|sentence-island|story-island)-/
const ISLAND = ['phonics-island', 'word-island', 'sentence-island', 'story-island']
const islandOf = (id) => { const i = ISLAND.findIndex((p) => id.startsWith(p)); return i < 0 ? 9 : i }
const isCourse = (it) => it.segments?.length > 0 && it.segments.every((s) => COURSE.test(s.id))

const lock = acquireLock()
if (!lock.ok) { console.error(`다른 run 이 돌고 있다(pid ${lock.holder?.pid ?? '?'}) — 멈춤`); process.exit(5) }
const done = (c) => { lock.release(); process.exit(c) }
try {
  const q = JSON.parse(fs.readFileSync(file, 'utf8'))
  const save = () => writeJsonFile(file, q)
  const at = new Date().toISOString()

  if (cmd === 'convert') {
    const src = q.items.filter((it) => it.state === 'queued' && it.approved === true && it.lane !== 'batch' && isCourse(it))
    const ids = new Set(q.items.map((i) => i.id))
    const made = []
    for (const it of src) {
      for (const s of it.segments) {
        let id = s.id
        for (let k = 2; ids.has(id); k++) id = `${s.id}~${k}`
        ids.add(id)
        made.push({ ...it, id, lane: 'batch', one_clip: true, segments: [{ ...s, n: 1, lane: 'batch' }], voices: [s.voice], styles: [s.style],
          seconds: Math.round((it.seconds / it.segments.length) * 10) / 10, state: 'queued', tries: 0, added: at, history: [{ at, event: 'one_clip_split', from: it.id }] })
      }
    }
    const by = made.reduce((a, m) => { const k = `${m.kind}|isl${islandOf(m.segments[0].id) + 3}`; a[k] = (a[k] ?? 0) + 1; return a }, {})
    console.log(`한 클립으로: 원 요청 ${src.length} → 클립 ${made.length} ${JSON.stringify(by)}${dry ? ' (dry)' : ''}`)
    if (dry) done(0)
    for (const it of src) { it.state = 'superseded'; it.history.push({ at, event: 'one_clip_split', to: 'batch-clip r29', clips: it.segments.length }) }
    q.items.push(...made)
    save()
    done(0)
  }

  if (cmd === 'submit') {
    const nWords = Number(arg('words', 0)), nSent = Number(arg('sentences', 0)), lines = Number(arg('lines', 200))
    const ready = q.items.filter((it) => it.one_clip && it.state === 'queued' && it.approved === true).sort((a, b) => a.id.localeCompare(b.id, 'en'))
    const isl3First = (a, b) => islandOf(a.id) - islandOf(b.id)
    const words = ready.filter((i) => i.kind === 'word').sort(isl3First).slice(0, nWords)
    const sents = ready.filter((i) => i.kind !== 'word').sort(isl3First).slice(0, nSent)
    const items = [...words, ...sents]
    const est = batchEstimate(items, cfg)
    const qd = quotaDay(new Date(), cfg.reset_hour_kst)
    const spent = (q.batches ?? []).filter((b) => b.day === qd).reduce((a, b) => a + (b.est_dollars ?? 0), 0)
    console.log(`보낼 것 낱말 ${words.length} · 문장 ${sents.length} · ${JSON.stringify(est)} · 오늘 배치 어림 ${spent.toFixed(2)}달러 · 남은 한 클립 ${ready.length}`)
    if (spent + est.dollars_batch > DAILY_MAX_DOLLARS) { console.log(`하루 상한 ${DAILY_MAX_DOLLARS}달러를 넘는다 — 보내지 않음`); done(6) }
    // --write-only <dir>: 보내지 않고 JSONL 만 써 둔다(상한이 풀리면 그대로 보냄 · 대기열 바꿈 0).
    const writeOnly = arg('write-only')
    if (writeOnly) {
      fs.mkdirSync(writeOnly, { recursive: true })
      const parts = []
      for (let i = 0; i < items.length; i += lines) {
        const group = items.slice(i, i + lines)
        const f = path.join(writeOnly, `part-${String(parts.length + 1).padStart(2, '0')}.jsonl`)
        fs.writeFileSync(f, group.map((it) => JSON.stringify({ key: it.id, request: batchBody(it, cfg) })).join('\n') + '\n')
        parts.push({ file: path.basename(f), lines: group.length, ...batchEstimate(group, cfg) })
      }
      fs.writeFileSync(path.join(writeOnly, 'index.json'), JSON.stringify({ made: at, model: cfg.model, parts }, null, 1))
      console.log(`JSONL ${parts.length}개 → ${writeOnly}`)
      done(0)
    }
    if (dry || !items.length) done(0)
    if (process.env.VOICE_GEN_APPROVED !== '1') throw new Error('생성 잠김: VOICE_GEN_APPROVED=1 필요')
    const key = loadKey()
    if (!key) throw new Error('Gemini 키 없음')
    q.batches ??= []
    for (let i = 0; i < items.length; i += lines) {
      const group = items.slice(i, i + lines)
      const display = `vf-clip-${qd}-${q.batches.length + 1}`
      const jsonl = group.map((it) => JSON.stringify({ key: it.id, request: batchBody(it, cfg) })).join('\n') + '\n'
      const bytes = Buffer.byteLength(jsonl)
      const start = await fetch('https://generativelanguage.googleapis.com/upload/v1beta/files', { method: 'POST', headers: { 'x-goog-api-key': key, 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start', 'X-Goog-Upload-Header-Content-Length': String(bytes), 'X-Goog-Upload-Header-Content-Type': 'application/jsonl', 'content-type': 'application/json' }, body: JSON.stringify({ file: { display_name: display } }) })
      const up = start.headers.get('x-goog-upload-url')
      if (!start.ok || !up) { console.log(`파일 올리기 시작 거절 HTTP ${start.status} — 멈춤(${group.length} 대기 그대로)`); break }
      const fin = await fetch(up, { method: 'POST', headers: { 'Content-Length': String(bytes), 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' }, body: jsonl })
      const fj = await fin.json().catch(() => null)
      if (!fin.ok || !fj?.file?.name) { console.log(`파일 올리기 거절 HTTP ${fin.status} — 멈춤`); break }
      const res = await fetch(`${API}/models/${cfg.model}:batchGenerateContent`, { method: 'POST', headers: { 'x-goog-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ batch: { display_name: display, input_config: { file_name: fj.file.name } } }) })
      const bj = await res.json().catch(() => null)
      if (!res.ok || !bj?.name) { console.log(`배치 만들기 거절 HTTP ${res.status} ${JSON.stringify(bj?.error?.message ?? '').slice(0, 160)} — 멈춤(줄 수를 줄여 다시)`); break }
      const ge = batchEstimate(group, cfg)
      const rec = { name: bj.name, display, at: new Date().toISOString(), day: qd, model: cfg.model, ids: group.map((g) => g.id), state: 'pending', collected: [], input_file: fj.file.name, one_clip: true, lines: group.length, est_seconds: ge.seconds, est_dollars: ge.dollars_batch }
      q.batches.push(rec)
      for (const it of group) { it.state = 'sent'; it.batch = rec.name; it.history.push({ at: rec.at, event: 'batch_sent', day: qd, batch: rec.name }) }
      const d = day(q, qd); d.batch ??= { jobs: 0, requests: 0, collected: 0 }; d.batch.jobs++; d.batch.requests += group.length
      save()
      console.log(`배치 ${display} · 줄 ${group.length} · 오디오 어림 ${ge.seconds}초 · 어림 ${ge.dollars_batch}달러`)
    }
    done(0)
  }
  console.error('사용: batch-clip.mjs convert|submit …'); done(1)
} finally { lock.release() }
