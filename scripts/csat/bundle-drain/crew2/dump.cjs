const f=process.argv[2];const d=require(f);const only=process.argv[3]?process.argv[3].split(','):null
for(const it of d.items){if(only&&!only.includes(it.id))continue;console.log('=====',it.id,'ans',it.answer,'v',it.analysis_version??'');console.log('STEM',it.source.stem)
for(const s of it.source.sentences)console.log(' ['+s.k+'] '+s.text)
console.log('CHOICES',JSON.stringify(it.source.choices))
console.log('TARGETS',JSON.stringify(it.targets))
for(const c of it.analysis.choices)console.log(` #${c.n} ${c.verdict} trap=${c.trap||''} | ${c.why_tempting||c.why_correct||''} | ${c.how_to_reject||''}`)
console.log('EVID',it.analysis.evidence_reasoning)}
