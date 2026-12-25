// scripts/csat/lib-lure-overlay.mjs
//
// 굽는 스크립트가 오답 이름을 **화면 도장과 같은 순서**로 읽는다: 분석 overlay → 없으면 DB, 그다음 원장 갈래 한 벌.
//   · 화면 쪽 정본: `apps/web/src/lib/csat/method/overlay.ts`(덮어 읽기) · `method/lure-names-core.ts`(갈래로 읽기).
//   · 여기는 맨 node 로 돌아야 해서 규칙을 다시 적는다. 어긋나면 `trap-atlas-overlay.test.ts` 가 빨개진다.
// 2026-12-23: 오답 지도 · 훈련 풀이 DB 이름으로 구워져, 같은 오답에 문항 화면과 다른 이름이 붙어 있었다.
import fs from 'node:fs'
import path from 'node:path'

const DIR = path.resolve('apps/web/src/lib/csat/method/ledger')
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))

export const OTHER = '기타'

const overlay = new Map()
for (const e of read('overlay.json').entries) if (e.field === 'choice_analysis' && Array.isArray(e.value)) overlay.set(e.item_id, e.value) // 뒤 줄이 이긴다

const table = read('lure-names.json')
const branches = new Set(table.branches)
const byName = new Map()
for (const system of Object.values(table.systems)) for (const [k, v] of Object.entries(system)) if (!byName.has(k)) byName.set(k, v)

/** 옛 이름 · 갈래 이름 → 원장 갈래. 이름이 없으면 null, 대응표 밖이면 「기타」 */
export function branchOf(raw) {
  const k = typeof raw === 'string' ? raw.trim() : ''
  if (!k) return null
  if (branches.has(k)) return k
  const hit = byName.get(k)
  if (hit) return hit
  const bare = k.replace(/\s*[(（].*[)）]\s*$/, '')
  return bare && bare !== k ? branchOf(bare) : OTHER
}

/** 화면이 읽는 오답 분석 — overlay 가 있으면 그것, 없으면 DB 값. `trap` 은 갈래 이름으로 바꿔 돌려준다 */
export function screenChoices(itemId, choiceAnalysis) {
  const rows = overlay.get(itemId) ?? (Array.isArray(choiceAnalysis) ? choiceAnalysis : [])
  return rows.map((c) => ({ ...c, trap: branchOf(c?.trap) ?? '' }))
}
