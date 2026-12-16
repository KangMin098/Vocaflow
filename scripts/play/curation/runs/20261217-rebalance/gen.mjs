// scripts/play/curation/runs/20261217-rebalance/gen.mjs
import fs from 'node:fs';
const cand = JSON.parse(fs.readFileSync('../20261217-stage0/slate_candidates.json','utf8')).candidates;
const addIds = ['21b7d884','252a231b','f99d2ef1','7a97ce8d','92f4469b','b610a058','1874a123','5548ad13','68ddeac1','6d6d0949','f46199a1','bafd3447'];
const AT = '2026-12-17T00:00:00.000Z', APPROVAL = 'play-curation-20261217-rebalance';
const adds = addIds.map(p => { const c = cand.find(x => x.id.startsWith(p));
  return { id: c.id, title: c.title, slate: { at: AT, stem: c.stem === true, type: c.type, shelf: c.shelf, stage: c.rule_stage, review: 'ai_review', approval: APPROVAL, stem_loop: c.stem_loop },
    reason: `두 판정 kids·유형/STEM 일치 (${c.type}${c.stem===true?'·STEM':''}, stage ${c.rule_stage})` + (c.flags.length ? ` · 주의 쪽 ${c.flags.join(',')}(두 판정 모두 kids)` : '') }; });
const R = (id,title,cell,rule,reason)=>({id,title,cell,rule,reason});
const removes = [
 R('bf99600f-a344-422c-80e1-cbbcf966ecae','Come Back, Cat! (lets_read)','2·story','1 duplicate','book_dash 판(682671ec, 두 판정 kids) 유지 · 이 판은 판정 없음'),
 R('ed596b9b-ff98-44fa-8edc-c71ae592e0a4','Foxy Joxy Plays a Trick (lets_read)','2·story','1 duplicate','book_dash 판(490fd9f3, 두 판정 kids) 유지 · 이 판은 판정 없음'),
 R('5a009eb2-ce38-42fc-bb87-98d8e8c00a53','Hippo Wants to Dance (book_dash)','2·story','1 duplicate','lets_read 판(4a41bf84, stage 3) 유지 · 과밀 칸 쪽 판 제외'),
 R('0d664487-90c8-4b56-83f9-fc0b13255547','I Will Help You (book_dash)','1·story','1 duplicate','lets_read 판(cc836a33, stage 4) 유지 · 과밀 칸 쪽 판 제외'),
 R('a82f1382-7d33-4c79-a735-c68630444cc6','The Best Nest (book_dash)','2·story','1 duplicate','lets_read 판(1bf0e555, play_loop sort_pattern) 유지 · 이 판은 loop 없음·신호 1'),
 R('9d091cab-b07c-4b25-bda5-25271c079df0','The Moon and the Cap (gdl)','1·story','1 duplicate','lets_read 판(0d3ab38b, stage 3) 유지 · 과밀 칸 쪽 판 제외'),
 R('6d51abae-3339-4dfd-bd6e-e13ac12c2ce6','We Are All Animals (gdl)','2·story·STEM','1 duplicate','lets_read 판(9c2a5650, stage 3) 유지 · 과밀 칸 쪽 판 제외'),
 R('3cb06b50-ca61-47ae-9b84-f3f7a4a1ac8e','We Are All Nepali (gdl)','2·story','1 duplicate','lets_read 판(4c1e764d, stage 1, 동일 신호) 유지 · 120권 칸 쪽 판 제외'),
 R('4a565cd9-9418-45c9-a483-d295bba3213d','Why Hippos Have No Hair (gdl)','2·story','1 duplicate','lets_read 판(98f28883, 두 판정 kids) 유지 · 이 판은 판정 불일치(kids/teen)'),
 R('0e408708-a6a2-4fe4-8adb-d3d2bbc6a5a7','Going to Market','2·story','2 hold','두 판정 모두 hold · play_loop 신호 0'),
 R('6fb266bc-10fe-427c-8eac-66d8802d97de','The Birthday Party','1·story','2 hold','두 판정 모두 hold · 유형 불일치(story/info)'),
 R('42f3b6eb-931a-44c9-901f-d4066b8d8098','I want to!','1·story','2 disagreement/hold','판정 kids/hold · loop 없음·신호 1 (My Red Skirt 와 동률 → 제목순)'),
];
if (adds.length !== removes.length) throw new Error('count mismatch');
const q = s => s.replace(/'/g,"''");
let sql = '-- play slate rebalance 20261217 — 추가 12 · 제외 12 (총 500 유지)\n';
for (const a of adds) sql += `update library_books set curation_metadata = jsonb_set(coalesce(curation_metadata,'{}'::jsonb), '{play_slate_p500}', '${q(JSON.stringify(a.slate))}'::jsonb, true) where id = '${a.id}' and not (coalesce(curation_metadata,'{}'::jsonb) ? 'play_slate_p500');\n`;
for (const r of removes) sql += `update library_books set curation_metadata = jsonb_set(curation_metadata, '{play_slate_p500,excluded}', '"rebalance_20261217"'::jsonb, true) where id = '${r.id}' and status <> 'published' and curation_metadata ? 'play_slate_p500' and not (curation_metadata->'play_slate_p500' ? 'excluded');\n`;
fs.writeFileSync('apply.sql', sql);
fs.writeFileSync('swaps.json', JSON.stringify({ note:'stage-0/1 STEM·info 보강 12 ↔ stage 1–2 story 과밀 칸 12 (총 500 유지). 제외 규칙: ①중복 판 ②판정 불일치/hold ③미발행 ready 중 play_loop 신호 최약. 발행본 제외 금지. stage-4 info 는 다른 소싱 후속. review: ai_review', approval: APPROVAL, adds, removes }, null, 1));
