// scripts/csat/bundle-drain/M2406/show.cjs — 원천 문항 보기(읽기 전용)
const j = require('./input.json')
for (const id of process.argv.slice(2)) {
  const i = j.items.find((x) => x.id === 'M2406#' + id)
  console.log(`\n=== ${i.id} ${i.type_id} ans=${i.answer} v${i.bind.version}\n${i.stem}`)
  for (const s of i.sentences) console.log(`[${s.k}] ${s.text}`)
  i.choices.forEach((c, n) => console.log(`(${n + 1}) ${c}`))
  console.log('locus', JSON.stringify(i.locus.sentence_index), i.locus.quote)
  for (const c of i.choice_analysis) console.log(`#${c.n} ${c.trap || ''} | ${(c.why_correct || c.how_to_reject || '').slice(0, 260)}`)
}
