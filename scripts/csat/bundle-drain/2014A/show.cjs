// scripts/csat/bundle-drain/2014A/show.cjs — input.json 문항을 사람이 읽는 꼴로 찍는다(작성용 · 읽기 전용)
const j = require('./input.json')
for (const id of process.argv.slice(2)) {
  const i = j.items.find((x) => x.id === id)
  console.log(`=== ${id} ${i.type_id} ans=${i.answer}`)
  for (const s of i.sentences) console.log(`[${s.k}] ${s.text}`)
  console.log('C', (i.choices || []).map((c, n) => `${n + 1})${typeof c === 'string' ? c : JSON.stringify(c)}`).join(' | '))
  console.log('Q', (i.locus.quote || '').slice(0, 200))
  for (const c of i.choice_analysis || []) if (c.verdict !== 'correct') console.log(`  ${c.n}[${c.trap || '-'}] T:${(c.why_tempting || '').slice(0, 150)} R:${(c.how_to_reject || '').slice(0, 170)}`)
}
