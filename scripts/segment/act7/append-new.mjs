// scripts/segment/act7/append-new.mjs
//
// new-episodes.json 의 추가 편을 각 칸 원고(v0~v2 draft.mjs · v3/v4 series-*.txt)와 texts.json 끝에 붙인다.
//   texts.json 행: review_applied:true(집필자 반영) · pass:true(precheck-new.mjs DB 자 확인 뒤) · added:'2026-12-05-o5'.
//   검수 행은 review.json 에 따로 붙인다(merge-rereview.mjs) — bind-reviews 는 순번으로 대응한다.
// 재실행 안전: 같은 series·episode 가 이미 있으면 건너뛴다.
//
// 실행: node scripts/segment/act7/append-new.mjs

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const { episodes } = JSON.parse(fs.readFileSync(path.join(here, 'new-episodes.json'), 'utf8'))
const js = (s) => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')
for (const e of episodes) {
  const dir = path.join(here, `v${e.rung}`)
  const tp = path.join(dir, 'texts.json')
  const raw = JSON.parse(fs.readFileSync(tp, 'utf8'))
  const list = Array.isArray(raw) ? raw : raw.texts
  if (list.some((t) => t.series === e.series && Number(t.episode) === e.episode)) { console.log(`  = 이미 있음 V${e.rung} ${e.series}#${e.episode}`); continue }
  const wc = e.body.split(/\s+/).filter(Boolean).length
  list.push({ series: e.series, episode: e.episode, title: e.title, rung: e.rung, measured_at_v: e.rung, review_applied: true, body: e.body, word_count: wc, pass: true, added: '2026-12-05-o5' })
  fs.writeFileSync(tp, JSON.stringify(raw, null, 1))
  // 원고
  if (e.rung <= 2) {
    const dp = path.join(dir, 'draft.mjs')
    let s = fs.readFileSync(dp, 'utf8')
    const end = s.lastIndexOf(']')
    const line = e.rung === 1
      ? `  // 2026-12-05 추가 편(O5 보류로 30편 미달)\n  S('${e.series}', ${e.episode}, ${JSON.stringify(e.title)}, \`\n${js(e.body)}\`),\n`
      : `  // 2026-12-05 추가 편(O5 보류로 30편 미달)\n  { series: '${e.series}', episode: ${e.episode}, title: ${JSON.stringify(e.title)}, body: \`${js(e.body)}\` },\n`
    s = s.slice(0, end) + line + s.slice(end)
    fs.writeFileSync(dp, s)
  } else {
    const f = fs.readdirSync(dir).filter((x) => /^series-.*\.txt$/.test(x)).find((x) => fs.readFileSync(path.join(dir, x), 'utf8').startsWith(`@series ${e.series}`))
    if (!f) throw new Error(`${e.series} 원고 파일 없음`)
    fs.appendFileSync(path.join(dir, f), `\n\n### ${e.title}\n${e.body}\n`)
  }
  console.log(`  + V${e.rung} ${e.series}#${e.episode} ${e.title} ${wc}w`)
}
