// scripts/segment/act7/merge-rereview.mjs
//
// 독립 재검수(act7/rereview.json)를 각 칸 review.json 에 합친다 — bind-reviews 가 순번으로 읽는 배열을 texts.json 순서에 맞춘다.
//   고친 글: 그 순번의 검수 행을 재검수 행으로 바꾼다(예전 행은 rereview_prev 에 남긴다).
//   추가 편: texts.json 순번 자리에 새 행을 넣는다.
//   재검수 FAIL 은 넣지 않는다(집필자가 고친 뒤 재검수가 PASS 로 바꿔야 한다).
// DB 쓰기 0 · 재실행 안전.
//
// 실행: node scripts/segment/act7/merge-rereview.mjs

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const rr = JSON.parse(fs.readFileSync(path.join(here, 'rereview.json'), 'utf8'))
for (const rung of [...new Set(rr.items.map((i) => i.rung))]) {
  const dir = path.join(here, `v${rung}`)
  const raw = JSON.parse(fs.readFileSync(path.join(dir, 'review.json'), 'utf8'))
  const key = Array.isArray(raw) ? null : ['texts', 'episodes', 'items', 'reviews'].find((k) => Array.isArray(raw[k]))
  const reviews = key ? raw[key] : raw
  const tr = JSON.parse(fs.readFileSync(path.join(dir, 'texts.json'), 'utf8'))
  const texts = Array.isArray(tr) ? tr : tr.texts
  let n = 0
  for (const it of rr.items.filter((i) => i.rung === rung)) {
    if (it.verdict !== 'PASS') { console.log(`  ✗ V${rung} ${it.title}: 재검수 ${it.verdict} — 넣지 않음`); continue }
    const idx = texts.findIndex((t) => t.series === it.series && Number(t.episode) === Number(it.episode))
    if (idx < 0) throw new Error(`V${rung} ${it.series}#${it.episode} 글 없음`)
    const prev = reviews[idx]
    const row = {
      series: it.series, episode: it.episode, title: it.title, O2: it.O2, O6: it.O6, age_band: it.age_band,
      continuity: it.continuity, verdict: it.verdict, fixes: it.fixes ?? [],
      rereviewer: rr.reviewer, rereviewed: rr.date,
      ...(prev && Number(prev.episode) === Number(it.episode) && !prev.rereviewer ? { rereview_prev: { O6: prev.O6, verdict: prev.verdict } } : {}),
    }
    if (idx < reviews.length) reviews[idx] = row
    else if (idx === reviews.length) reviews.push(row)
    else throw new Error(`V${rung} 순번 ${idx} 앞에 빈 검수 행이 있다`)
    n++
  }
  fs.writeFileSync(path.join(dir, 'review.json'), JSON.stringify(raw, null, 1) + '\n')
  console.log(`V${rung}: 재검수 ${n}행 합침 · 검수 ${reviews.length} / 글 ${texts.length}`)
}
