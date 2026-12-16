// scripts/play/curation/runs/20261217-rebalance/gen-s4.mjs
import fs from 'node:fs';
const s = JSON.parse(fs.readFileSync('../20261217-s4info/slate_candidates.json','utf8'));
const APPROVAL = 'play-curation-20261217-rebalance', AT = '2026-12-17T00:00:00.000Z';
const skip = { '1e4549a2':'Turtle Story — 2,077낱말 상한 경계(조정자 지시)', '9345746f':'Drones — 판정 age 불일치', 'ff645f6e':'Reitumetse — STEM 판정 불일치' };
const adds = s.stage4_info.filter(c => !skip[c.id.slice(0,8)]).map(c => ({ id:c.id, title:c.title,
  slate:{ at:AT, stem:c.stem===true, type:'info', shelf:c.shelf, stage:4, review:'ai_review', approval:APPROVAL, stem_loop:c.stem_loop },
  reason:`stage-4 info 보강 · 두 판정 kids·info 일치${c.stem===true?' · STEM':''}` }));
const R=(id,title,cell,rule,reason)=>({id,title,cell,rule,reason});
const removes = [
 R('5f21e71c-8555-4c88-9dc5-4781f569b964','My Red Skirt','1·story','2 hold','판정 hold/kids · loop 없음·신호 1'),
 R('3bc9bf8f-3eaf-4ca5-98c1-84b11b188021','The dancing goat','1·story','2 hold','판정 hold/kids · loop 없음·신호 2'),
 R('a490d67e-8d62-44ea-920c-add2b80afb33','The cooking game','1·story','2 hold','판정 hold/all · loop 없음·신호 2'),
 R('f7c7c354-2908-411c-ac2e-d67f99f8dc89','The sticky doll','2·story','2 hold','판정 hold/all · loop 없음·신호 2'),
 R('0face907-f523-410c-8404-418a678bbe58','Monkey eats his own tail','1·story','2 disagreement','판정 kids/all · loop 없음·신호 2'),
 R('6d28e2d2-6f21-4112-bab1-fc530c664a09','Joanna’s Grannies','1·story','2 disagreement','유형 불일치 story/info · loop 없음·신호 2'),
];
if (adds.length !== removes.length) throw new Error(`count ${adds.length}/${removes.length}`);
const q = x => x.replace(/'/g,"''");
let sql = '-- 2차: stage-4 info 6 ↔ stage 1–2 story 6\n';
for (const a of adds) sql += `update library_books set curation_metadata = jsonb_set(coalesce(curation_metadata,'{}'::jsonb), '{play_slate_p500}', '${q(JSON.stringify(a.slate))}'::jsonb, true) where id = '${a.id}' and not (coalesce(curation_metadata,'{}'::jsonb) ? 'play_slate_p500');\n`;
sql += `update library_books set curation_metadata = jsonb_set(curation_metadata, '{play_slate_p500,excluded}', '"rebalance_20261217"'::jsonb, true) where id in (${removes.map(r=>`'${r.id}'`).join(',')}) and status <> 'published' and curation_metadata ? 'play_slate_p500' and not (curation_metadata->'play_slate_p500' ? 'excluded');\n`;
fs.writeFileSync('apply-s4.sql', sql);
const sw = JSON.parse(fs.readFileSync('swaps.json','utf8'));
sw.round2 = { note:'조정자 추가 지시: 20261217-s4info stage-4 info 중 두 판정 kids·info 일치 6권 ↔ stage 1–2 story 6권', skipped: skip, adds, removes };
fs.writeFileSync('swaps.json', JSON.stringify(sw, null, 1));
