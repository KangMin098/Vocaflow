// scripts/play/sound/openai-map-r37.mjs
// 37차 ⑥ — 구현이 연결할 표: 앱 소리 경로(/kids/media/…) → OpenAI 클립(개발 Storage 공개 주소). 묶음마다 한 파일.
//   앱 경로는 소리 대기열(queue.json)의 out 이 먼저 — 없으면 코스(c3~c6) 낱말·문장은 PLAY_AUDIO_TODO_ISLAND3-6.json 의 같은 글 paths 모두, 낭독(narr/…)은 /kids/media/<key>.wav,
//   지금 앱 음원 바꾸기(g12)는 장부의 out 경로. 원래 출처(Gemini·SAPI)는 replaces 칸에 남긴다(지우지 않음).
//   쪽 이음 파일(p03 = 문장 클립 이음)은 구현의 assemble 이 새 문장 클립으로 다시 잇는다 — 이 표는 문장 클립까지만.
// 실행: node openai-map-r37.mjs <inventory.json> <ledger.jsonl> <out 폴더> <groups,…>
import fs from 'node:fs'
import path from 'node:path'

const [invFile, ledgerFile, outDir, groupArg] = process.argv.slice(2)
const MAIN = 'D:/workspace/projects/vocaflow/main'
const PUB = 'https://jajenrevcbmrpaliomxv.supabase.co/storage/v1/object/public'
const inv = JSON.parse(fs.readFileSync(invFile, 'utf8'))
const led = new Map()
for (const l of fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(l); if (r.status === 'ok' && r.storage) led.set(r.clip, r) }
const todo = JSON.parse(fs.readFileSync(path.join(MAIN, 'docs/vocaflow-2.0/PLAY_AUDIO_TODO_ISLAND3-6.json'), 'utf8'))
const todoPaths = new Map()
for (const i of todo.items) if (i.lang === 'en') todoPaths.set(i.text, [...(todoPaths.get(i.text) ?? []), ...i.paths])
// 앱 경로 1순위 = main 소리 대기열(scripts/kids/voice/queue/queue.json)의 id → out(항목과 segments 모두)
const queueOut = new Map()
for (const it of JSON.parse(fs.readFileSync(path.join(MAIN, 'scripts/kids/voice/queue/queue.json'), 'utf8')).items) for (const sg of [it, ...(it.segments ?? [])]) if (sg.id && sg.out && !queueOut.has(sg.id)) queueOut.set(sg.id, sg.out)
fs.mkdirSync(outDir, { recursive: true })
const NAMES = { c3: '섬 3 코스', c4: '섬 4 코스', c5: '섬 5 코스', c6: '섬 6 코스', n4: '섬 4 낭독', n5: '섬 5 낭독', n6: '섬 6 낭독', g12: '지금 앱 Gemini·SAPI 바꾸기', nb: '새 책' }
const all = {}
for (const g of groupArg.split(',')) {
  const rows = inv.rows.filter((r) => r.group === g)
  const entries = [], missing = []
  for (const r of rows) {
    const c = led.get(r.clip)
    const own = queueOut.get(r.key) ?? (r.key.startsWith('narr/') ? `/kids/media/${r.key}.wav` : r.replaces ? r.replaces.out : null)
    // 코스 낱말·문장은 같은 글의 할 일 paths 를 모두 더한다(같은 글 한 클립 — JSONL 줄이 없는 경로도 같은 파일)
    const app = [...new Set([own, ...(r.group.startsWith('c') && !r.key.startsWith('narr/') ? (todoPaths.get(r.text) ?? []) : [])].filter(Boolean))]
    if (!c) { missing.push({ key: r.key, text: r.text, clip: r.clip }); continue }
    entries.push({ key: r.key, app_paths: app, url: `${PUB}/${c.storage}`, clip: r.clip, seconds: c.seconds, text: r.text, source: { provider: 'openai', model: c.model, voice: c.voice, made: c.made, text_sha256: c.text_sha256, file_sha256: c.file_sha256 }, replaces: r.replaces ?? { engine: 'gemini(보내지 않은 JSONL 줄 — 이전 음원 없음)', jsonl: r.from } })
  }
  const noPath = entries.filter((e) => !e.app_paths.length).length
  const out = { made: new Date().toISOString(), group: g, name: NAMES[g], rows: rows.length, ready: entries.length, missing: missing.length, no_app_path: noPath, format: 'wav · 24 kHz · 16-bit · mono', entries, missing_list: missing }
  fs.writeFileSync(path.join(outDir, `map-${g}.json`), JSON.stringify(out, null, 1) + '\n')
  all[g] = { rows: rows.length, ready: entries.length, missing: missing.length, no_app_path: noPath, seconds: Math.round(entries.reduce((a, e) => a + e.seconds, 0)) }
}
console.log(JSON.stringify(all, null, 1))
