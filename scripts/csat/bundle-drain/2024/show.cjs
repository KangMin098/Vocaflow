const s=require('./src/input.json');const ids=process.argv.slice(2)
for(const i of s.items){if(ids.length&&!ids.includes(i.id.split('#')[1]))continue
console.log(`\n### ${i.id} ${i.type_id} ans=${i.answer} stem=${i.stem}`)
for(const x of i.sentences)console.log(` [${x.k}] ${x.text}`)
console.log(' CHOICES',JSON.stringify(i.choices))
console.log(' LOCUS',JSON.stringify(i.locus))
for(const c of i.choice_analysis||[])console.log(` CA${c.n} ${c.trap||''} | ${c.verdict||''} | ${c.why||c.reason||c.explanation||JSON.stringify(c).slice(0,300)}`)}
