// scripts/play/sound/cast/measure-target.mjs
// 37차 20:00 ① 과녁 — 앱의 Gemini Sulafat 클립에서 낱말 20 · 문장 20 · 낭독 20 을 재어 과녁 값을 낸다(읽기만 · 요청은 공개 Storage 내려받기뿐).
// 실행: node --tls-max-v1.2 scripts/play/sound/cast/measure-target.mjs <voice-g1.json> <public-dir> <narr.json> <tmpdir> <out.json>
import fs from 'node:fs'
import path from 'node:path'
import { measure, median, countWords } from '../voice-measure-lib.mjs'

const [vg, pub, narrFile, tmp, out] = process.argv.slice(2)
const j = JSON.parse(fs.readFileSync(vg, 'utf8'))
const sul = Object.entries(j.clips).filter(([, c]) => c.voice === 'Sulafat')
const pick = (arr, n) => arr.filter((_, i) => i % Math.max(1, Math.floor(arr.length / n)) === 0).slice(0, n)
const fileOf = (k) => { const p = path.join(pub, 'kids/media/voice-g1', `${k}.wav`); return fs.existsSync(p) ? p : null }
// 낱말 = voice-g1/word 폴더(파일 이름이 낱말 · 같은 Gemini 판)
const wdir = path.join(pub, 'kids/media/voice-g1/word')
const words = pick(fs.readdirSync(wdir).filter((n) => n.endsWith('.wav')).sort(), 20).map((n) => [`word/${n.slice(0, -4)}`, { text: n.slice(0, -4) }])
const sents = pick(sul.filter(([k, c]) => countWords(c.text) >= 3 && fileOf(k)), 20)
const narr = JSON.parse(fs.readFileSync(narrFile, 'utf8'))
fs.mkdirSync(tmp, { recursive: true })
const rows = []
for (const [k, c] of words) rows.push({ group: 'word', text: c.text, ...measure(fileOf(k), 1) })
for (const [k, c] of sents) rows.push({ group: 'sentence', text: c.text, ...measure(fileOf(k), countWords(c.text)) })
for (const n of narr) {
  const f = path.join(tmp, path.basename(n.u))
  if (!fs.existsSync(f)) fs.writeFileSync(f, Buffer.from(await (await fetch(n.u)).arrayBuffer()))
  rows.push({ group: 'narration', text: n.t, ...measure(f, countWords(n.t)) })
}
const sum = {}
for (const g of ['word', 'sentence', 'narration']) {
  const r = rows.filter((x) => x.group === g)
  sum[g] = { n: r.length, pitch: median(r.map((x) => x.pitch)), range_st: median(r.map((x) => x.range_st)), wps: median(r.map((x) => x.wps)), seconds: median(r.map((x) => x.seconds)), pause: median(r.flatMap((x) => x.pauses)), lufs: median(r.map((x) => x.lufs)) }
}
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-28 37차 20:00 ① 과녁 · Gemini Sulafat', summary: sum, rows }, null, 1) + '\n')
console.log(JSON.stringify(sum, null, 1))
