const j=require("./input.json");const want=process.argv.slice(2);
for(const i of j.items){const n=i.id.split('#')[1];if(want.length&&!want.includes(n))continue;
console.log("\n=== "+i.id,i.type_id,"ans",i.answer,"| stem:",i.stem);
for(const s of i.sentences)console.log(" ["+s.k+"] "+s.text);
console.log(" CHOICES:",JSON.stringify(i.choices));
console.log(" LOCUS:",JSON.stringify(i.locus.quote),"idx",JSON.stringify(i.locus.sentence_index));
for(const c of i.choice_analysis||[]){const o={...c};console.log("  CA",JSON.stringify(o).slice(0,420))}}
