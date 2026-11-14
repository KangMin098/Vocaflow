// scripts/csat/vocab-load.mjs
//
// **문항별 어휘 부담을 센다**(트랙 B · B10-1) — DB 의 지문(`csat_items.passage`)을 앱과 같은 토크나이저로 자르고,
// 사전(`shared_dictionary`)의 V-Level 을 기존 RPC `textfit_resolve_levels`(TextFit 이 쓰는 것 · 읽기 전용)로 붙여
// 문항마다 **수준별 낱말 수만** 낸다. DB 에는 아무것도 쓰지 않는다. 재실행 안전(같은 입력이면 같은 출력).
//
//   node --tls-max-v1.2 scripts/csat/vocab-load.mjs            # 세어서 요약만 출력(파일을 쓰지 않는다)
//   node --tls-max-v1.2 scripts/csat/vocab-load.mjs --write    # apps/web/src/lib/csat/vocab-load-data.json 을 다시 만든다
//
// 산출 파일에는 **숫자와 문항 id · 지문 해시 앞 12자**뿐이다 — 지문 · 낱말 · 선지 글자는 들어가지 않는다.
//   items[문항 id] = [지문 해시, 전체 낱말 수, 사전에서 못 찾은 낱말 수, V0 … V11 낱말 수]   (낱말 수 = 등장 횟수 기준)
// 지문이 바뀌면 해시가 달라진다 — 읽는 쪽(`lib/csat/vocab-load.ts`)은 해시를 판정에 쓰지 않고, 이 스크립트를 다시 돌려 맞춘다.
// 대상: 범위 안(in_scope) 독해 문항(18번 이후) 가운데 지문이 있는 것. 평가원 · 학력평가 모두 센다(숫자만 · 내부 판정용).
// Node 22.18+ 가 필요하다(토크나이저가 .ts 라 형식 제거로 그대로 불러 쓴다).

import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { isKiceExam } from './lib-exam-id.mjs'

for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.resolve(f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {
    /* 없으면 다음 후보 */
  }
}

const WRITE = process.argv.includes('--write')
/** 어느 집합을 셀지 — all(기본 · 평가원 + 학력평가) | kice(평가원만). 자료 파일은 all 로 만든다 */
const SET = process.argv.includes('--set') ? process.argv[process.argv.indexOf('--set') + 1] : 'all'
if (SET !== 'all' && SET !== 'kice') throw new Error('--set 은 all 또는 kice')
if (WRITE && SET !== 'all') throw new Error('자료 파일은 --set all 로만 만든다')
const OUT = 'apps/web/src/lib/csat/vocab-load-data.json'
const LEVELS = 12
// ⚠️ API 는 RPC 결과도 1,000행에서 조용히 끊는다 — 한 번에 그보다 적은 표면형만 넘긴다(결과는 입력당 많아야 한 줄).
//    3,000개씩 넘겼을 때 「못 찾은 낱말 67.6%」가 나왔다(2026-11-14 · 8회 × 1,000행에서 잘림).
const BATCH_WORDS = 800

const { tokenizeText } = await import(pathToFileURL(path.resolve('apps/web/src/lib/text-extract/tokenize.ts')).href)
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

// 지문 읽기 — 고유 키(id) 커서(OFFSET 없음)
const rows = []
for (let cursor = null; ;) {
  let q = db.from('csat_items').select('id, no, passage').eq('in_scope', true).gte('no', 18).not('passage', 'is', null).order('id', { ascending: true }).limit(500)
  if (cursor !== null) q = q.gt('id', cursor)
  const { data, error } = await q
  if (error) throw new Error(`csat_items 조회 실패: ${error.message}`)
  rows.push(...data)
  if (data.length < 500) break
  cursor = data[data.length - 1].id
}

const items = rows
  .filter((r) => typeof r.passage === 'string' && r.passage.trim().length > 0 && (SET === 'all' || isKiceExam(String(r.id).split('#')[0])))
  .map((r) => {
    const tok = tokenizeText(r.passage)
    return { id: r.id, hash: crypto.createHash('sha256').update(r.passage).digest('hex').slice(0, 12), counts: tok.counts, total: Object.values(tok.counts).reduce((s, n) => s + n, 0) }
  })

// 표면형 → V-Level (묶어서 조회)
const level = new Map()
const pending = [...new Set(items.flatMap((i) => Object.keys(i.counts).map((w) => w.toLowerCase())))]
let calls = 0
for (let i = 0; i < pending.length; i += BATCH_WORDS) {
  const { data, error } = await db.rpc('textfit_resolve_levels', { p_words: pending.slice(i, i + BATCH_WORDS) })
  if (error) throw new Error(`textfit_resolve_levels 실패: ${error.message}`)
  calls++
  if (data.length >= 1000) throw new Error('RPC 결과가 1,000행 상한에 닿았다 — 묶음을 줄여야 한다')
  for (const r of data) if (Number.isInteger(r.v_level) && r.v_level >= 0 && r.v_level < LEVELS) level.set(r.surface, r.v_level)
}

const out = {}
let unresolvedWords = 0
let totalWords = 0
for (const it of items) {
  const hist = new Array(LEVELS).fill(0)
  let unresolved = 0
  for (const [surface, n] of Object.entries(it.counts)) {
    const lv = level.get(surface.toLowerCase())
    if (lv === undefined) unresolved += n
    else hist[lv] += n
  }
  out[it.id] = [it.hash, it.total, unresolved, ...hist]
  unresolvedWords += unresolved
  totalWords += it.total
}

const ids = Object.keys(out).sort()
const sorted = Object.fromEntries(ids.map((id) => [id, out[id]]))
const sum = new Array(LEVELS).fill(0)
for (const id of ids) for (let l = 0; l < LEVELS; l++) sum[l] += out[id][3 + l]
console.log(`읽은 문항 ${rows.length} · 지문 있는 문항 ${items.length} · 고유 표면형 ${pending.length} · RPC ${calls}회 · 수준을 찾은 표면형 ${level.size}`)
console.log(`전체 낱말 ${totalWords} · 사전에서 못 찾은 낱말 ${unresolvedWords}(${totalWords ? ((unresolvedWords / totalWords) * 100).toFixed(1) : '—'}%)`)
console.log(`수준별 낱말 수 V0…V11: ${sum.join(' ')}`)

if (WRITE) {
  const body = JSON.stringify({ levels: LEVELS, shape: ['hash', 'total', 'unresolved', 'v0..v11'], items: sorted })
  // 한 문항 한 줄 — 다시 만들 때 차이가 문항 단위로 보이게
  const pretty = body.replace('"items":{', '"items":{\n').replace(/\],"/g, '],\n"').replace(/\]\}\}$/, ']\n}}') + '\n'
  JSON.parse(pretty)
  fs.writeFileSync(path.resolve(OUT), pretty)
  console.log(`썼다: ${OUT} (${ids.length}문항 · ${Buffer.byteLength(pretty)}바이트)`)
} else {
  console.log('파일을 쓰지 않았다(--write 로 다시 만든다)')
}
