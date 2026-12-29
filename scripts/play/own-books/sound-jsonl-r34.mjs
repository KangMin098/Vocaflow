// scripts/play/own-books/sound-jsonl-r34.mjs
// 34차 ⑤ (12-28 06:15 조율 5) — 소리 JSONL 을 ①(단계 4 우리 글 12권)·②(캐릭터 책 12권)까지 넣어 다시 맞춘다. 보내지 않는다 · DB 쓰기 0 · 대기열 쓰기 0.
//   바탕 = 32차 reviews/r32/jsonl-ready(코스 1,754 + 섬 4~6 낭독 1,346 = 3,100줄 · 그대로 둔다 · 대조만).
//   더하는 줄 = books.json 의 책마다 쪽 글을 문장으로 나눠 문장 하나 = 배치 한 줄(r32 낭독 줄과 같은 모양 · 같은 clear 목소리·말투 = narr-01.jsonl 첫 줄을 본뜸).
//     열쇠 narr/own-r34/<책 id>/pNNsK-clear(책 id 가 아직 DB 책이 아니므로 글쓴이 id — DB 에 들이면 그 book_id 로 바꿔 끼운다).
//   초 어림 = r32 낭독의 낱말당 초(낭독 초 ÷ 낭독 줄 겉 낱말) × 새 줄 겉 낱말. 값 어림 = main 대기열 batchEstimate(cfg 그대로).
// 실행: node sound-jsonl-r34.mjs <books.json> <out-dir> [--only-pass]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const MAIN_Q = 'D:/workspace/projects/vocaflow/main/scripts/kids/voice/queue'
const { loadConfig } = await import(`file:///${MAIN_Q}/config.mjs`)
const { batchEstimate } = await import(`file:///${MAIN_Q}/batch.mjs`)
const [booksFile, out] = process.argv.slice(2)
if (!out) throw new Error('사용: sound-jsonl-r34.mjs <books.json> <out-dir> [--only-pass]')
const onlyPass = process.argv.includes('--only-pass')
const { cfg } = loadConfig()
const R32 = path.join(here, '..', 'open-books', 'reviews', 'r32', 'jsonl-ready')
const r32 = JSON.parse(fs.readFileSync(path.join(R32, 'index.json'), 'utf8'))
const surface = (t) => String(t).match(/[A-Za-z]+(?:['’][A-Za-z]+)*/g) ?? []
const sentences = (s) => s.match(/[^.!?]+[.!?]+["')”]*|[^.!?]+$/g)?.map((x) => x.trim()).filter(Boolean) ?? []

// r32 낭독 줄 — 본(목소리·말투)과 낱말당 초
const narrFiles = fs.readdirSync(R32).filter((f) => /^narr-\d+\.jsonl$/.test(f)).sort()
const narr = narrFiles.flatMap((f) => fs.readFileSync(path.join(R32, f), 'utf8').trim().split('\n').map((l) => JSON.parse(l)))
const tmpl = narr[0]
const narrWords = narr.reduce((a, l) => a + surface(l.request.contents[0].parts[0].text).length, 0)
const narrSeconds = Object.values(r32.story_narration.by_island).reduce((a, x) => a + x.seconds, 0)
const perWord = narrSeconds / narrWords

const data = JSON.parse(fs.readFileSync(booksFile, 'utf8'))
const books = data.books.filter((b) => !onlyPass || b.verdict === 'pass')
const lines = []
const byKind = {}
for (const b of books) {
  let w = 0, n = 0
  for (const p of b.pages) sentences(p.text).forEach((t, k) => {
    const line = structuredClone(tmpl)
    line.key = `narr/own-r34/${b.id}/p${String(p.n).padStart(2, '0')}s${k + 1}-clear`
    line.request.contents[0].parts[0].text = t
    lines.push(line); w += surface(t).length; n++
  })
  const k = byKind[b.kind] ??= { books: 0, lines: 0, words: 0, seconds: 0 }
  k.books++; k.lines += n; k.words += w; k.seconds += w * perWord
}
for (const k of Object.values(byKind)) k.seconds = Math.round(k.seconds)
const dup = lines.length - new Set(lines.map((l) => l.key)).size
if (dup) throw new Error(`열쇠 겹침 ${dup}`)
fs.mkdirSync(out, { recursive: true })
const parts = []
for (let i = 0; i * 200 < lines.length; i++) {
  const g = lines.slice(i * 200, i * 200 + 200)
  const file = `own-${String(i + 1).padStart(2, '0')}.jsonl`
  fs.writeFileSync(path.join(out, file), g.map((l) => JSON.stringify(l)).join('\n') + '\n')
  parts.push({ file, lines: g.length })
}
const addSeconds = Object.values(byKind).reduce((a, k) => a + k.seconds, 0)
const est = batchEstimate([{ seconds: r32.estimate.seconds + addSeconds, segments: [] }], cfg)
const addEst = batchEstimate([{ seconds: addSeconds, segments: [] }], cfg)
const index = {
  made: '2026-12-28 34차(06:15 조율 5) · 보내지 않음',
  model: cfg.model ?? null,
  voice: tmpl.request.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,
  base_r32: { lines: r32.lines, seconds: r32.estimate.seconds, dir: '../../open-books/reviews/r32/jsonl-ready (그대로 · 대조만)' },
  added: { lines: lines.length, seconds: addSeconds, by_kind: byKind, per_word_seconds: Math.round(perWord * 1000) / 1000, only_pass: onlyPass, estimate: { dollars_batch: addEst.dollars_batch, dollars_interactive: addEst.dollars_interactive } },
  total: { lines: r32.lines + lines.length, seconds: est.seconds, dollars_batch: est.dollars_batch, dollars_interactive: est.dollars_interactive },
  parts,
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1) + '\n')
console.log(JSON.stringify({ added: index.added, total: index.total }))
