// scripts/csat/bundle-drain/2019/show2.cjs — show.cjs 의 짧은 판(분석 설명을 줄여 찍는다)
const s = require('./input.json')
const cut = (t, n) => (t && t.length > n ? t.slice(0, n) + '…' : t || '')
for (const id of process.argv.slice(2)) {
  const x = s.items.find((i) => i.id === id)
  console.log(`\n=== ${x.id} ${x.type_id} ans=${x.answer} | ${x.stem}`)
  for (const t of x.sentences) console.log(` [${t.k}] ${t.text}`)
  console.log(' CH:', JSON.stringify(x.choices))
  console.log(' LOCQ:', cut(x.locus.quote, 160))
  for (const c of x.choice_analysis ?? []) if (c.trap) console.log(`  (${c.n}) ${c.trap} | T:${cut(c.why_tempting, 110)} | R:${cut(c.how_to_reject, 110)}`)
}
