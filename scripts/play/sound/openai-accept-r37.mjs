// scripts/play/sound/openai-accept-r37.mjs
// 37차 ③ — 두 번 탈락(fail) 클립 가운데 「받아 적기가 같은 소리의 다른 철자로 적은 것」만 통과로 바꾼다.
//   같은 소리: 영국·미국 철자(colour/color …) · 동음이의어(board/bored · know/no · for/four/4 …) · 글자 이름(be/B · pea/P).
//   세 받아 적기 가운데 하나라도 낱말마다 같은 소리 묶음 안이면 통과(check.by = "same-sound:<모델>"). 나머지는 fail 그대로(목록).
//   통과한 클립은 개발 Storage 에 올리고(upsert false) 장부에 ok 한 줄을 더한다(앞 줄은 지우지 않음).
// 실행(apps/web 에서): node --env-file=<env> ../../scripts/play/sound/openai-accept-r37.mjs <ledger.jsonl> <wav 폴더> [--upload]
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { words } from './openai-tts-lib.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const req = createRequire(path.resolve(HERE, '../../../apps/web/package.json'))
const [ledgerFile, wavDir] = process.argv.slice(2)
const upload = process.argv.includes('--upload')
const SETS = [
  ['colour', 'color'], ['colourful', 'colorful'], ['favourite', 'favorite'], ['neighbour', 'neighbor'], ['practise', 'practice'], ['realise', 'realize'],
  ['metre', 'meter'], ['fibre', 'fiber'], ['disc', 'disk'], ['mum', 'mom'], ['mamma', 'mama'], ['learnt', 'learned'],
  ['board', 'bored'], ['buy', 'by', 'bye'], ["you're", 'your', 'yore'], ['know', 'no'], ['wear', 'where'], ['high', 'hi'], ['knee', 'nee', 'ni'],
  ['be', 'b', 'bee'], ['for', 'four', '4'], ['pea', 'p', 'pee'], ["they're", 'there', 'their'], ['too', 'two', 'to', '2'], ['won', 'one', '1'],
  ['sew', 'so', 'sow'], ['ok', 'okay'], ['weigh', 'way'], ['write', 'right'], ['meet', 'meat'], ['see', 'c', 'sea'], ['read', 'reed'], ['wrap', 'rap'], ['eye', 'i', 'aye'],
  // 주인공 이름(캐릭터 책) — 소리는 같고 받아 적기만 흔한 철자로 적는다
  ['kol', 'cole', 'coal'],
]
const canon = new Map()
for (const s of SETS) for (const w of s) canon.set(w, s[0])
// 띄어쓰기만 다른 것(night light/nightlight · can not/cannot · rain water/rainwater)은 같은 소리 — 사이 칸을 빼고 견준다
const norm = (s) => words(s).map((w) => canon.get(w) ?? w).join('')
const rows = fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
const last = new Map()
for (const r of rows) last.set(r.clip, r)
const db = upload ? req('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) : null
const accepted = [], still = []
// 로컬 wav 는 처음 만든 소리다 — 그 소리의 받아 적기(그 클립의 첫 check.tried)로 견준다(다시 만들기 줄에는 tried 가 없다)
const firstTried = new Map()
for (const r of rows) if (r.check?.tried && !firstTried.has(r.clip)) firstTried.set(r.clip, r.check.tried)
for (const r of last.values()) {
  if (r.status !== 'fail') continue
  const tried = firstTried.get(r.clip) ?? []
  const hit = tried.find((t) => norm(t.heard) === norm(r.text))
  if (!hit) { still.push({ clip: r.clip, group: r.group, kind: r.kind, text: r.text, heard: tried.map((t) => t.heard) }); continue }
  let storage = null
  if (upload) {
    const object = `openai/${r.voice}/${r.clip}.wav`
    const { error } = await db.storage.from('play-book-audio').upload(object, fs.readFileSync(path.join(wavDir, `${r.clip}.wav`)), { contentType: 'audio/wav', upsert: false })
    if (error && !/exists|Duplicate/i.test(error.message)) throw new Error(`올리기 실패 ${object}: ${error.message}`)
    storage = `play-book-audio/${object}`
  }
  const row = { ...r, status: 'ok', storage, check: { by: `same-sound:${hit.by}`, heard: hit.heard, tried }, est_usd: 0 }
  accepted.push(row)
  if (upload) fs.appendFileSync(ledgerFile, JSON.stringify(row) + '\n')
}
console.log(JSON.stringify({ accepted: accepted.length, still_fail: still.length, accepted_texts: accepted.map((a) => a.text), still }, null, 1))
