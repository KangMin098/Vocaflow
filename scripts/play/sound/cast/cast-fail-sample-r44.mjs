// scripts/play/sound/cast/cast-fail-sample-r44.mjs
// 44차 ① 소리 탈락 표본 120 — fails-r43-after.json 의 남은 탈락에서 갈래(why)마다 · 목소리마다 고르게 골라 scope 를 낸다.
//   cast-run --keep-fails <dir> 로 다시 만들어 탈락 음원을 남기고, 그다음 `index` 단계가 ledger 의 받아 적힌 글로 index.json 을 쓴다.
// 실행(작업 폴더 뿌리): node scripts/play/sound/cast/cast-fail-sample-r44.mjs scope <out.json>  |  index <dir>
import fs from 'node:fs'
import path from 'node:path'
const C = 'scripts/play/sound/cast/'
const [step, arg] = process.argv.slice(2)
if (step === 'scope') {
  const d = JSON.parse(fs.readFileSync(C + 'fails-r43-after.json', 'utf8'))
  const retry = JSON.parse(fs.readFileSync(C + 'scope-retry-r43.json', 'utf8')).rows
  const QUOTA = { name: 20, cut: 14, noise: 1 }
  const pick = []
  const groups = {}
  for (const r of d.rows) (groups[r.why] ??= []).push(r)
  for (const [why, rs] of Object.entries(groups)) {
    const want = QUOTA[why] ?? 120 - Object.values(QUOTA).reduce((a, b) => a + Math.min(b, (groups[Object.keys(QUOTA).find((k) => QUOTA[k] === b)] ?? []).length), 0)
    const byVoice = {}
    for (const r of rs) (byVoice[r.voice] ??= []).push(r)
    const vs = Object.values(byVoice)
    for (let i = 0; pick.filter((p) => p.why === why).length < Math.min(want, rs.length); i++) for (const v of vs) if (v[i] && pick.filter((p) => p.why === why).length < want) pick.push(v[i])
  }
  const rows = pick.map((p, i) => ({ ...retry.find((r) => r.key === p.key), sample_no: i + 1, why: p.why }))
  fs.writeFileSync(arg, JSON.stringify({ made: '2026-12-30 44차 ①', rows }, null, 1) + '\n')
  console.log(JSON.stringify({ rows: rows.length, by: rows.reduce((a, r) => ((a[r.why] = (a[r.why] ?? 0) + 1), a), {}) }))
} else if (step === 'index') {
  const scope = JSON.parse(fs.readFileSync(C + 'scope-fail-sample-r44.json', 'utf8')).rows
  const led = new Map()
  for (const l of fs.readFileSync(C + 'ledger.jsonl', 'utf8').split('\n').filter(Boolean)) { const x = JSON.parse(l); led.set(`${x.voice}|${x.text}`, x) }
  const items = []
  for (const r of scope) {
    const x = led.get(`${r.voice ?? { tier1: 'coral', tier2: 'ash', tier3: 'ballad' }[r.role]}|${r.text}`)
    const file = x && fs.existsSync(path.join(arg, `${x.clip}.wav`)) ? `${x.clip}.wav` : null
    items.push({ no: r.sample_no, file, script: r.text, heard: x?.check?.tried?.map((t) => ({ by: t.by, heard: t.heard })) ?? (x?.check?.heard ? [{ by: x.check.by, heard: x.check.heard }] : []), why: r.why, voice: x?.voice, status_now: x?.status, key: r.key })
  }
  fs.writeFileSync(path.join(arg, 'index.json'), JSON.stringify({ made: '2026-12-30 44차 ①', for: 'Codex 검수 — 검사기 탓 · 음원 탓 가르기(REPORT-sound-3.md)', note: 'status_now ok 는 이번에 다시 만들어 통과한 것(file 없음)', items }, null, 1) + '\n')
  console.log(JSON.stringify({ items: items.length, with_file: items.filter((i) => i.file).length, now_ok: items.filter((i) => i.status_now === 'ok').length }))
}
