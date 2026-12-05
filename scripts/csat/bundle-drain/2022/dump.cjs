const s=require('./input.json');const [a,b]=process.argv.slice(2).map(Number)
for(const i of s.items){const n=+i.id.split('#')[1];if(n<a||n>b)continue
console.log(`\n===== ${i.id} ${i.type_id} ans ${i.answer} v${i.bind.version} sha ${i.bind.passage_sha}`)
console.log('STEM',i.stem)
for(const x of i.sentences)console.log(x.k,x.text)
console.log('CH',JSON.stringify(i.choices))
console.log('LOC',JSON.stringify(i.locus).slice(0,700))
for(const c of i.choice_analysis||[]){const {n,trap,verdict,...r}=c;console.log(' ca',n,trap||'-',JSON.stringify(r).slice(0,300))}
}
