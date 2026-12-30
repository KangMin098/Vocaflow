// scripts/play/sound/cast/cast-fail-sort-r43.mjs
// 43차 ② 소리 탈락 나눠 적기 — 맵에 빠진 줄(scope 에 있고 map 에 없는 키)을 ledger 의 마지막 탈락 기록으로 까닭별로 나눈다.
//   까닭: name(이름 · 지어낸 낱말만 다르게 받아 적음) · mishear(그 밖 받아 적기 어긋남) · cut(뒤가 잘림 — 받아 적은 낱말이 글보다 25% 넘게 적음)
//         · noise(받아 적은 낱말이 글보다 25% 넘게 많음 · 소리 아닌 글자) · limit(받아 적기 없음 · 오류 · 한도) · none(ledger 기록 없음)
//   같은 글 · 같은 목소리가 세 번 이상 떨어졌으면 three_strikes 목록에 남긴다(다시 만들지 않는다 — 글을 고칠지는 목록을 보고).
// 읽기만 · 파일 하나 쓰기(재실행 안전). 실행(작업 폴더 뿌리): node scripts/play/sound/cast/cast-fail-sort-r43.mjs <out.json> <scope:map> ...
import fs from 'node:fs'
const [out, ...pairs] = process.argv.slice(2)
const C = 'scripts/play/sound/cast/'
const roster = JSON.parse(fs.readFileSync('docs/vocaflow-2.0/PLAY_WORD_FRIENDS_ROSTER.json', 'utf8'))
const NAMES = new Set([...roster.friends.map((f) => f.name.toLowerCase()), 'tam', 'gus', 'wen', 'lok', 'zin', 'pem', 'hum', 'mip', 'pip'])
const ledger = fs.readFileSync(C + 'ledger.jsonl', 'utf8').trim().split('\n').map((l) => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
const fails = new Map()
for (const r of ledger) if (r.status === 'fail') { const k = `${r.voice}|${r.text}`; const a = fails.get(k) ?? []; a.push(r); fails.set(k, a) }
const words = (s) => (s ?? '').toLowerCase().match(/[a-z']+/g) ?? []
function why(text, rec) {
  const heard = rec?.check?.tried?.map((t) => t.heard).filter((h) => typeof h === 'string') ?? []
  if (!rec) return 'none'
  if (!heard.length) return 'limit'
  const want = words(text)
  const best = heard.map(words).sort((a, b) => Math.abs(a.length - want.length) - Math.abs(b.length - want.length))[0]
  if (best.length < want.length * 0.75) return 'cut'
  if (best.length > want.length * 1.25 + 1) return 'noise'
  const diff = want.filter((w) => !best.includes(w))
  if (diff.length && diff.every((w) => NAMES.has(w) || !/[aeiou]/.test(w) || w.length <= 3 && /^[a-z]+$/.test(w) && NAMES.has(w))) return 'name'
  if (diff.length && diff.every((w) => NAMES.has(w))) return 'name'
  return 'mishear'
}
const VOICE = { teacher: 'marin', tier1: 'coral', tier2: 'ash', tier3: 'ballad' }
const rows = [], by = {}, strikes = []
for (const p of pairs) {
  const [scopeName, mapName] = p.split(':')
  const scope = JSON.parse(fs.readFileSync(C + scopeName, 'utf8')).rows
  const map = JSON.parse(fs.readFileSync(C + 'map/' + mapName, 'utf8'))
  const mr = map.entries ?? []
  const have = new Set(Array.isArray(mr) ? mr.map((r) => r.key) : Object.keys(mr))
  for (const r of scope) {
    if (have.has(r.key)) continue
    const voice = r.voice ?? VOICE[r.role]
    const recs = fails.get(`${voice}|${r.text}`) ?? []
    const w = why(r.text, recs[recs.length - 1])
    const n = recs.length
    by[w] = (by[w] ?? 0) + 1
    const row = { key: r.key, map: mapName, voice, text: r.text, why: w, fails: n, heard: recs[recs.length - 1]?.check?.tried?.[0]?.heard ?? null }
    rows.push(row)
    if (n >= 3) strikes.push(row)
  }
}
fs.writeFileSync(out, JSON.stringify({ made: '2026-12-30 43차 ②', rule: '같은 글 · 같은 목소리 세 번 탈락 → three_strikes 에 남기고 다시 만들지 않는다', by, missing: rows.length, three_strikes: strikes.length, strikes, rows }, null, 1) + '\n')
console.log(JSON.stringify({ missing: rows.length, by, three_strikes: strikes.length }))
