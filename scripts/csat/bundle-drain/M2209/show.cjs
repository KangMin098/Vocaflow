const d=require('./input.json');const want=process.argv.slice(2);
for(const i of d.items){if(want.length&&!want.includes(i.id.split('#')[1]))continue;
console.log('=====',i.id,i.type_id,'ans',i.answer,'sha',i.bind.passage_sha,'v',i.bind.version);console.log('STEM',i.stem);
for(const s of i.sentences)console.log(' ['+s.k+'] '+s.text.replace(/\s+/g,' '));
console.log('CHOICES',JSON.stringify(i.choices));console.log('LOCUS',JSON.stringify(i.locus));
for(const c of i.choice_analysis||[])console.log(' CA',c.n,c.trap||'-','|',"T:"+(c.why_tempting||"")+" || R:"+(c.how_to_reject||""));}
