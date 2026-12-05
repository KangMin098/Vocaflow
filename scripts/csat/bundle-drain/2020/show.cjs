// scripts/csat/bundle-drain/2020/show.cjs — input.json 한 문항을 읽기 좋게 펼친다(작성 도우미)
const s = require('./input.json')
for (const id of process.argv.slice(2)) {
  const x = s.items.find((i) => i.id === id)
  console.log(`\n=== ${x.id} ${x.type_id} ans=${x.answer} v${x.bind.version} | ${x.stem}`)
  console.log('TK:', x.takeaway?.core, '/', x.takeaway?.method)
  for (const t of x.sentences) console.log(` [${t.k}] ${t.text}`)
  console.log(' CH:', JSON.stringify(x.choices))
  console.log(' LOC:', JSON.stringify(x.locus))
  console.log(' DI:', x.design_intent)
  for (const c of x.choice_analysis ?? []) console.log(`  (${c.n}) ${c.trap ?? ''} | lure:${c.lure_quote ?? ''} | T:${c.why_tempting ?? c.why_correct ?? ''} | R:${c.how_to_reject ?? ''}`)
}
