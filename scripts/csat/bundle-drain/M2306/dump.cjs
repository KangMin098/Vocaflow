const s=require('./input.json');const [a,b]=process.argv.slice(2).map(Number)
for(const i of s.items){const n=+i.id.split('#')[1];if(n<a||n>b)continue
console.log('=====',i.id,'locus k',JSON.stringify(i.locus.sentence_index),'allowed',JSON.stringify(i.evidence_allowed||i.allowed||null))
for(const c of i.choice_analysis||[]){const {n,trap,verdict,...r}=c;console.log(' #'+n,trap||'',JSON.stringify(r))}}
