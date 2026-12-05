// scripts/segment/act8/placement-items/survive.mjs
//
// 읽기 전용. measure.json 의 문항(현행 은행 + draft.json 초안)을 `/start` 와 같은 거르기
// (placementBank.filterPlacementItems — 사전 정보는 app/start/page.tsx 와 같은 두 질의)로 통과시켜
// 칸별로 실제 화면에 남는 문항 수를 센다. 실행: node --tls-max-v1.2 --experimental-strip-types survive.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '../../../..')
const require = createRequire(path.join(root, 'apps/web/package.json'))
const { createClient } = require('@supabase/supabase-js')
const { filterPlacementItems, regularStems } = await import(
  pathToFileURL(path.join(root, 'apps/web/src/lib/learner/placementBank.ts')).href
)

const env = {}
for (const line of fs.readFileSync(path.join(root, 'apps/web/.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const m = JSON.parse(fs.readFileSync(path.join(here, 'measure.json'), 'utf8'))
const draftPath = path.join(here, 'draft.json')
const draft = fs.existsSync(draftPath) ? JSON.parse(fs.readFileSync(draftPath, 'utf8')).items : []

async function dictFor(words) {
  const cand = [...new Set(words.flatMap((w) => [w, ...regularStems(w)]))]
  const cols = 'word, meaning_ko, inflected_forms, base_word'
  const rows = []
  for (let i = 0; i < cand.length; i += 200) {
    const s = cand.slice(i, i + 200)
    const [a, b] = await Promise.all([
      db.from('shared_dictionary').select(cols).in('word', s),
      db.from('shared_dictionary').select(cols).overlaps('inflected_forms', s),
    ])
    if (a.error || b.error) throw new Error((a.error ?? b.error).message)
    rows.push(...a.data, ...b.data)
  }
  const map = new Map()
  for (const r of rows)
    map.set(r.word.toLowerCase(), {
      word: r.word.toLowerCase(),
      hasMeaning: !!(r.meaning_ko && r.meaning_ko.trim()),
      inflectedForms: (r.inflected_forms ?? []).map((x) => x.toLowerCase()),
      baseWord: r.base_word,
    })
  return map
}

function count(items, dict) {
  const out = {}
  for (const band of ['middle', 'general']) {
    const kept = filterPlacementItems(items, dict, band)
    out[band] = {}
    for (const k of kept) (out[band][k.level] ??= []).push(k.word)
  }
  return out
}

const before = m.questions.map((q) => ({ id: q.id, word: q.word, level: q.target_v_level }))
const after = [...before, ...draft.map((d, i) => ({ id: `draft-${i}`, word: d.word, level: d.target_v_level }))]
const dict = await dictFor(after.map((x) => x.word))
const res = { before: count(before, dict), after: count(after, dict) }
fs.writeFileSync(path.join(here, 'survive.json'), JSON.stringify(res, null, 1))
for (const k of ['before', 'after'])
  for (const band of ['middle', 'general'])
    console.log(k, band, Object.entries(res[k][band]).map(([l, w]) => `V${l}:${w.length}`).join(' '))
