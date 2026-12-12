// docs/csat-learner/method/m2/myths.mjs
// M2 반박조 — 수능 영어 통념을 item-design.json(573문항) 과 허용 회차 지문으로 센다.
// 실행: node docs/csat-learner/method/m2/myths.mjs  (읽기 전용 · DB 미접속)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '../../../..');
const EXCL = new Set(['2023', 'M2409', '2018']);
const NO_OPEN = new Set(['2026', 'M2706', 'M2609', '2019', 'M2106']);
const design = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/csat/method/item-design.json'), 'utf8'));
const items = Object.entries(design.items).filter(([id]) => !EXCL.has(id.split('#')[0]));

// 지문(허용 회차만)
const drain = path.join(ROOT, 'scripts/csat/bundle-drain');
const text = new Map();
for (const e of fs.readdirSync(drain)) {
  if (!/^(20\d\d[AB]?|M\d{4})$/.test(e) || EXCL.has(e) || NO_OPEN.has(e)) continue;
  const p = [path.join(drain, e, 'input.json'), path.join(drain, e, 'src/input.json')].find(fs.existsSync);
  if (!p) continue;
  for (const x of JSON.parse(fs.readFileSync(p, 'utf8')).items) text.set(x.id, x);
}

const out = {};
const rec = (key, holds, id, scope) => {
  const r = (out[key] ||= { scope, holds: 0, fails: 0, fail_ids: [], hold_ids: [] });
  if (holds) { r.holds++; r.hold_ids.push(id); } else { r.fails++; r.fail_ids.push(id); }
};
const by = (pred) => items.filter(([, v]) => pred(v));
const MAIN = new Set(['R-GIST', 'R-TOPIC', 'R-TITLE', 'R-CLAIM', 'X-TITLE']);
const BLANK = new Set(['R-BLANK', 'R-BLANK2', 'X-BLANK', 'X-BLANK2']);
const norm = (s) => s.replace(/[^a-z0-9 ]/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
function locusIdx(x) {
  const q = norm(x.locus?.quote || '').slice(0, 40);
  if (!q) return -1;
  return x.sentences.findIndex((s) => norm(s.text).includes(q));
}

// 1 주제문은 첫 문장 — 설계 place · 지문 locus 위치
for (const [id, v] of by((v) => MAIN.has(v.type_id))) rec('1.place', v.evidence.place === '앞', id, '대의 5유형 설계 place');
for (const [id, x] of text) {
  if (!MAIN.has(x.type_id) || !design.items[id]) continue;
  const i = locusIdx(x);
  if (i < 0) continue;
  rec('1.text', i === 0, id, '대의 유형 locus 문장 = 첫 문장');
  rec('1.last', i === x.sentences.length - 1, id, '대의 유형 locus 문장 = 마지막 문장');
}

// 2 however/but 뒤가 답
const CONTRA = /^(however|but|yet|still|instead|nevertheless|on the other hand|in contrast)\b/i;
for (const [id, x] of text) {
  if (!(MAIN.has(x.type_id) || BLANK.has(x.type_id)) || !design.items[id]) continue;
  const ci = x.sentences.findIndex((s) => CONTRA.test(s.text.replace(/^[^A-Za-z]+/, '')) || /,\s*however,/i.test(s.text));
  if (ci < 0) { rec('2.none', true, id, '대의·빈칸 중 전환어 문장이 없는 지문'); continue; }
  const i = locusIdx(x);
  if (i < 0) continue;
  rec('2.text', i === ci || i === ci + 1, id, '전환어 있는 대의·빈칸: locus = 전환 문장 또는 다음 문장');
}
for (const [id, v] of by((v) => MAIN.has(v.type_id) || BLANK.has(v.type_id))) rec('2.sig', v.evidence.signal === '대조·전환', id, '대의·빈칸 설계 signal=대조·전환');

// 3 빈칸 근거는 뒤쪽
for (const [id, v] of by((v) => BLANK.has(v.type_id))) rec('3', v.evidence.place === '뒤', id, '빈칸 4유형 place=뒤');

// 4 요지/주제/제목/주장은 같은 방법 — what·how·must 분포는 표로 따로
const dist = {};
for (const [, v] of by((v) => MAIN.has(v.type_id))) {
  const d = (dist[v.type_id] ||= { n: 0, what: {}, how: {}, change: {} });
  d.n++;
  d.what[v.answer_make.what] = (d.what[v.answer_make.what] || 0) + 1;
  d.how[v.answer_make.how] = (d.how[v.answer_make.how] || 0) + 1;
  for (const l of Object.values(v.lures || {})) d.change[l.change] = (d.change[l.change] || 0) + 1;
}

// 5 오답은 지문에 없는 말 — 참 진술(일치·순서 등) 제외 오답 선지
for (const [id, v] of items) for (const l of Object.values(v.lures || {})) {
  if (l.change === '바뀜 없음(참)' || l.change === '배치 어긋남') continue;
  rec('5', l.change === '지문 밖 진술', id, '내용 오답 선지(참·배치 제외)');
}
for (const [id, v] of items) for (const l of Object.values(v.lures || {})) {
  if (l.change === '바뀜 없음(참)' || l.change === '배치 어긋남') continue;
  rec('5.keep', l.keep === '지문 낱말·소재', id, '내용 오답 선지가 지문 낱말·소재를 그대로 씀');
}

// 6 정답은 지문 말을 바꿔 쓴다
for (const [id, v] of items) rec('6', v.answer_make.how === '바꿔 말하기', id, '전 573 how=바꿔 말하기');
for (const [id, v] of by((v) => MAIN.has(v.type_id) || BLANK.has(v.type_id) || v.type_id === 'R-SUMMARY')) rec('6.main', v.answer_make.how === '바꿔 말하기', id, '대의·빈칸·요약 how=바꿔 말하기');

// 7 순서는 지시어만 / 8 삽입은 지시어·연결어 끊김
for (const [id, v] of by((v) => /ORDER/.test(v.type_id))) rec('7', v.evidence.signal === '지시어', id, '순서 60 signal=지시어');
for (const [id, v] of by((v) => /ORDER/.test(v.type_id))) rec('7.any', ['지시어', '연결어'].includes(v.evidence.signal), id, '순서 signal ∈ 지시어·연결어');
for (const [id, v] of by((v) => v.type_id === 'R-INSERT')) rec('8', ['지시어', '연결어', '대조·전환'].includes(v.evidence.signal), id, '삽입 40 signal ∈ 지시어·연결어·대조');

// 9 반복되는 말이 주제 — 설계 what + 지문 최빈 내용어가 정답에만 있나
for (const [id, v] of by((v) => MAIN.has(v.type_id))) rec('9.what', v.answer_make.what === '반복된 말', id, '대의 설계 what=반복된 말');
const STOP = new Set('that this with from they their them have will what when which there these those been were more most than into about also such other some only very would could should because people often your just even being many much make made does like over each then them while where after before through'.split(' '));
const stem = (w) => w.replace(/(ies|es|s|ing|ed|ly)$/, '');
for (const [id, x] of text) {
  if (!['R-TOPIC', 'R-TITLE', 'X-TITLE'].includes(x.type_id) || !x.choices || x.answer == null) continue;
  const cnt = {};
  for (const s of x.sentences) for (const w of norm(s.text).split(' ')) if (w.length >= 4 && !STOP.has(w)) cnt[stem(w)] = (cnt[stem(w)] || 0) + 1;
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!top) continue;
  const has = (c) => norm(c).split(' ').some((w) => stem(w) === top);
  const ans = has(x.choices[x.answer - 1]);
  const lureHas = x.choices.filter((c, i) => i !== x.answer - 1 && has(c)).length;
  rec('9.text', ans && lureHas === 0, id, '영어 선지 주제·제목: 최빈 내용어가 정답에만');
  rec('9.lure', lureHas > 0, id, '최빈 내용어가 오답 선지에도 들어감');
}

// 10 should/must 문장이 주장
const DEON = /\b(should|must|need to|have to|ought to|it is (important|essential|necessary))\b/i;
for (const [id, x] of text) {
  if (!['R-CLAIM', 'R-GIST'].includes(x.type_id) || !design.items[id]) continue;
  const i = locusIdx(x);
  if (i < 0) continue;
  const any = x.sentences.some((s) => DEON.test(s.text));
  rec(any ? '10.with' : '10.without', any ? DEON.test(x.sentences[i].text) : false, id, any ? '당위 표현 있는 주장·요지: locus가 그 문장' : '당위 표현 없는 주장·요지');
}

// 11 정답 선지엔 극단어가 없다 (영어 선지)
const ABS = /\b(only|always|never|all|every|completely|entirely|solely|no one|nothing)\b/i;
for (const [id, x] of text) {
  if (!x.choices || x.answer == null || !design.items[id]) continue;
  if (!x.choices.every((c) => /^[\x00-\x7F‘’“”―–—]+$/.test(String(c)))) continue;
  x.choices.forEach((c, i) => {
    if (!ABS.test(c)) return;
    rec('11', i !== x.answer - 1, id, '극단어 든 영어 선지가 오답');
  });
}

// 12 무관한 문장은 다른 소재 문장
for (const [id, v] of by((v) => v.type_id === 'R-IRRELEVANT')) rec('12', v.evidence.signal === '없음', id, '무관 20 근거 표지 없음');
const irrKeep = {};
for (const [, v] of by((v) => v.type_id === 'R-IRRELEVANT')) irrKeep[v.answer_make.how] = (irrKeep[v.answer_make.how] || 0) + 1;

const sig = (pred) => { const c = {}; for (const [, v] of by(pred)) c[v.evidence.signal] = (c[v.evidence.signal] || 0) + 1; return c; };
const place = (pred) => { const c = {}; for (const [, v] of by(pred)) c[v.evidence.place] = (c[v.evidence.place] || 0) + 1; return c; };
const res = {
  n_items: items.length, n_text: [...text.keys()].filter((k) => design.items[k]).length,
  checks: Object.fromEntries(Object.entries(out).map(([k, r]) => [k, { scope: r.scope, holds: r.holds, fails: r.fails, fail_ex: [...new Set(r.fail_ids)].slice(0, 3), hold_ex: [...new Set(r.hold_ids)].slice(0, 2) }])),
  main_dist: dist, order_signal: sig((v) => /ORDER/.test(v.type_id)), insert_signal: sig((v) => v.type_id === 'R-INSERT'),
  blank_place: place((v) => BLANK.has(v.type_id)), main_place: place((v) => MAIN.has(v.type_id)), irr_how: irrKeep,
};
console.log(JSON.stringify(res, null, 1));
