const d=require('./input.json');const want=process.argv.slice(2);
for(const i of d.items){if(want.length&&!want.includes(i.id.split('#')[1]))continue;
console.log('=====',i.id,i.type_id,'ans',i.answer);console.log('STEM',i.stem);
for(const s of i.sentences)console.log(' ['+s.k+'] '+s.text.replace(/\s+/g,' '));
console.log('CH',JSON.stringify(i.choices));console.log('LOC',JSON.stringify(i.locus.sentence_index),i.locus.quote);
for(const c of i.choice_analysis||[])console.log(' CA',c.n,c.trap||'-','|',(c.why_tempting||c.why_correct||'').slice(0,160));}
