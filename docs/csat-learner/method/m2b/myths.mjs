// docs/csat-learner/method/m2b/myths.mjs — M2 통념 반박(읽기 전용). node myths.mjs → myths.json
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const M1B = path.resolve(here, '../../../../scripts/csat/method/m1b');
const SKIP = ['2023', 'M2409', '2018']; // 홀드아웃(2026·M2706·M2609·2019·M2106)은 폴더에 없고 열지 않는다
const exOf = id => id.split('#')[0];
const matrix = JSON.parse(fs.readFileSync(path.join(M1B, 'm1b-matrix.json'), 'utf8'));
const items = Object.fromEntries(Object.entries(matrix.items).filter(([id]) => !SKIP.includes(exOf(id))));
const exams = [...new Set(Object.keys(items).map(exOf))];
const IN = {}, SA = {}, SB = {};
for (const e of exams) {
  for (const it of JSON.parse(fs.readFileSync(path.join(M1B, 'in', e + '.json'), 'utf8')).items) IN[it.id] = it;
  Object.assign(SA, JSON.parse(fs.readFileSync(path.join(M1B, 'solve-A', e + '.json'), 'utf8')).items);
  Object.assign(SB, JSON.parse(fs.readFileSync(path.join(M1B, 'solve-B', e + '.json'), 'utf8')).items);
}
const ess = s => new Set((s?.steps || []).filter(x => x.essential).flatMap(x => x.k || []));
const core = id => { const a = ess(SA[id]), b = ess(SB[id]); return [...a].filter(k => b.has(k)).sort((x, y) => x - y); };
const ok = id => IN[id] && SA[id] && SB[id];
const ids = t => Object.keys(items).filter(id => t.includes(items[id].type) && ok(id));
const agreed = lab => Object.entries(lab || {}).filter(([, v]) => v >= 2).map(([k]) => k);
const out = [];

// M1 주제문은 첫 문장
{ const T = ['R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE', 'R-CLAIM'];
  const sup = [], ag = [], none = []; let last = 0, lastOnly = 0;
  for (const id of ids(T)) { const c = core(id); const n = IN[id].sentences.length;
    if (!c.length) { none.push(id); continue; }
    (c.includes(0) ? sup : ag).push(id);
    if (c.includes(n - 1)) last++; if (c.includes(n - 1) && !c.includes(0)) lastOnly++; }
  out.push({ id: 'M1', myth: '주제문은 첫 문장', types: T,
    test: '두 풀이(A·B)가 모두 essential 단계에서 짚은 k(core)에 k=0이 있으면 받침, core가 있는데 k=0이 없으면 반대(core 없음은 제외).',
    support: sup, against: ag, no_core: none, aux: { core_has_last: last, last_without_first: lastOnly } }); }

// M2 however/but 뒤가 답
{ const CON = /^(However|But|Yet|Still|Nevertheless|Instead)\b|,\s*however,/;
  const sup = [], ag = [], fam = {};
  for (const id of Object.keys(items).filter(ok)) {
    const cs = IN[id].sentences.filter(s => CON.test(s.text.replace(/^\(?[A-C]\)\s*/, ''))).map(s => s.k);
    if (!cs.length) continue; const c = new Set(core(id)); if (!c.size) continue;
    const hit = cs.some(k => c.has(k) || c.has(k + 1)); (hit ? sup : ag).push(id);
    const t = items[id].type; fam[t] ??= [0, 0]; fam[t][hit ? 0 : 1]++; }
  out.push({ id: 'M2', myth: 'however/but 뒤가 답', test: '역접 문장(문두 However/But/Yet/Still/Nevertheless/Instead 또는 ", however,")이 있고 core가 있는 문항에서, 역접 문장 k 또는 k+1이 core에 있으면 받침, 없으면 반대.', support: sup, against: ag, aux: { by_type_support_against: fam } }); }

// M3 빈칸은 바로 앞뒤 재진술
{ const sup = [], ag = [], dist = {};
  for (const id of ids(['R-BLANK', 'X-BLANK', 'R-BLANK2'])) {
    const b = IN[id].sentences.filter(s => /_{3,}/.test(s.text)).map(s => s.k); const c = core(id);
    if (!b.length || !c.length) continue;
    const far = Math.max(...c.map(k => Math.min(...b.map(x => Math.abs(k - x)))));
    dist[far] = (dist[far] || 0) + 1; (far <= 1 ? sup : ag).push(id); }
  out.push({ id: 'M3', myth: '빈칸은 빈칸 문장 바로 앞뒤 재진술로 풀린다', test: '빈칸 문장 k_b에 대해 core의 모든 k가 |k−k_b|≤1이면 받침, 2 이상 떨어진 k가 하나라도 있으면 반대.', support: sup, against: ag, aux: { max_distance_hist: dist } }); }

// M4 순서는 지시어만
const DEM = /^(\(?[A-C]\)\s*)?(this|these|that|those|such|it|its|they|them|their|he|she|him|his|her|the latter|the former|the same|there|here)\b/i;
const CONN = /^(\(?[A-C]\)\s*)?(but|however|yet|so|thus|therefore|hence|instead|also|moreover|furthermore|in addition|for example|for instance|in contrast|by contrast|similarly|likewise|on the other hand|as a result|consequently|still|nevertheless|rather|in other words|in fact|indeed|first|second|finally|then|meanwhile|otherwise|after all|in short|sure|even so|unlike|while|although|because|since)\b/i;
{ const sup = [], ag = [], mix = [];
  for (const id of ids(['R-ORDER', 'X-ORDER'])) {
    const m = [SA[id].decisive_marker || '', SB[id].decisive_marker || ''].map(x => DEM.test(x.trim()));
    (m[0] && m[1] ? sup : !m[0] && !m[1] ? ag : mix).push(id); }
  out.push({ id: 'M4', myth: '순서는 지시어만 보면 된다', test: '두 풀이의 decisive_marker가 모두 지시어·대명사로 시작하면 받침, 둘 다 아니면 반대(연결사·내용어·시간 표지), 갈리면 혼합.', support: sup, against: ag, mixed: mix }); }

const lureIds = Object.keys(items).filter(id => Object.keys(items[id].lures || {}).length);
// M5 오답은 대부분 지문 밖
{ const sup = [], ag = []; let ch = 0, o5 = 0;
  for (const id of lureIds) { const L = Object.values(items[id].lures); const o = L.filter(l => agreed(l).includes('지문 밖에서 끌어오기')).length;
    ch += L.length; o5 += o; (o * 2 > L.length ? sup : ag).push(id); }
  out.push({ id: 'M5', myth: '오답은 대부분 지문 밖 내용', test: '문항별 오답 선지 중 두 crew 모두 「지문 밖에서 끌어오기」로 단 선지가 과반이면 받침, 아니면 반대.', support: sup, against: ag, aux: { lure_choices: ch, outside_agreed: o5 } }); }

// M6 요지·주제·제목 같은 방법
{ const T = ['R-GIST', 'R-TOPIC', 'R-TITLE']; const F = ['must_do', 'how', 'signal']; const share = {};
  const labs = id => new Set(F.flatMap(f => agreed(items[id][f]).map(k => f + ':' + k)));
  for (const t of T) { const I = ids([t]); share[t] = { n: I.length }; for (const id of I) for (const k of labs(id)) share[t][k] = (share[t][k] || 0) + 1; }
  const p = (t, k) => (share[t][k] || 0) / share[t].n;
  const keys = [...new Set(T.flatMap(t => Object.keys(share[t]).filter(k => k !== 'n')))];
  const diffs = keys.map(k => ({ label: k, pct: Object.fromEntries(T.map(t => [t, Math.round(p(t, k) * 100)])), gap: Math.round((Math.max(...T.map(t => p(t, k))) - Math.min(...T.map(t => p(t, k)))) * 100) })).sort((a, b) => b.gap - a.gap);
  const sup = [], ag = [];
  for (const t of T) for (const id of ids([t])) { const h = labs(id);
    const off = keys.some(k => h.has(k) && p(t, k) - T.filter(x => x !== t).reduce((a, x) => a + p(x, k), 0) / 2 >= 0.25);
    (off ? ag : sup).push(id); }
  out.push({ id: 'M6', myth: '요지·주제·제목은 같은 방법', test: '세 유형의 합의(=2) must_do/how/signal 라벨 문항 비율을 구하고, 문항이 「자기 유형에서 다른 두 유형 평균보다 25%p 이상 많은 라벨」을 가지면 반대(유형 고유 방법 사용), 아니면 받침.', support: sup, against: ag, aux: { n: Object.fromEntries(T.map(t => [t, share[t].n])), top_gaps: diffs.slice(0, 6) } }); }

// M7 연결사가 정답 결정
{ const sup = [], ag = [], mix = [], byType = {};
  for (const id of Object.keys(items).filter(id => SA[id] && SB[id])) {
    const m = [SA[id].decisive_marker || '', SB[id].decisive_marker || ''].map(x => CONN.test(x.trim()));
    const g = m[0] && m[1] ? sup : !m[0] && !m[1] ? ag : mix; g.push(id);
    if (g === sup) byType[items[id].type] = (byType[items[id].type] || 0) + 1; }
  out.push({ id: 'M7', myth: '연결사가 정답을 결정한다', test: '두 풀이 decisive_marker가 모두 연결사(목록)로 시작하면 받침, 둘 다 아니면 반대, 갈리면 혼합.', support: sup, against: ag, mixed: mix, aux: { support_by_type: byType } }); }

// M8 반대말 선지가 가장 흔한 함정
{ const tot = {}; const sup = [], ag = [];
  for (const id of lureIds) { const c = {}; for (const l of Object.values(items[id].lures)) for (const k of agreed(l)) { c[k] = (c[k] || 0) + 1; tot[k] = (tot[k] || 0) + 1; }
    const mx = Math.max(0, ...Object.values(c)); if (!mx) continue; ((c['방향·극성 뒤집기'] || 0) === mx ? sup : ag).push(id); }
  out.push({ id: 'M8', myth: '반대말(방향·극성 뒤집기) 선지가 가장 흔한 함정', test: '문항별 합의 오답 라벨 중 「방향·극성 뒤집기」가 최다(동률 포함)면 받침, 아니면 반대. 전체 선지 라벨 합계 병기.', support: sup, against: ag, aux: { lure_label_totals: Object.fromEntries(Object.entries(tot).sort((a, b) => b[1] - a[1])) } }); }

// M9 함정은 어려운 번호대에서만 다르다
{ const bands = {}; for (const id of lureIds) { const b = items[id].band; bands[b] ??= { choices: 0 }; for (const l of Object.values(items[id].lures)) { bands[b].choices++; for (const k of agreed(l)) bands[b][k] = (bands[b][k] || 0) + 1; } }
  const labs = [...new Set(Object.values(bands).flatMap(o => Object.keys(o).filter(k => k !== 'choices')))];
  const pct = Object.fromEntries(Object.entries(bands).sort().map(([b, o]) => [b, Object.fromEntries(labs.map(k => [k, Math.round(100 * (o[k] || 0) / o.choices)]))]));
  const top = id => { const c = {}; for (const l of Object.values(items[id].lures)) for (const k of agreed(l)) c[k] = (c[k] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const sup = [], ag = [];
  for (const id of lureIds.filter(id => ['18~24', '25~28'].includes(items[id].band))) { const t = top(id); if (!t) continue; (['없는 서술 얹기', '지문 밖에서 끌어오기'].includes(t) ? sup : ag).push(id); }
  out.push({ id: 'M9', myth: '함정은 어려운 번호대에서만 다르다', test: '번호대별 합의 오답 라벨 비율표. 문항 단위: 18~28번대 문항의 최다 합의 라벨이 일반형(없는 서술 얹기/지문 밖)이면 받침, 다른 함정이면 반대(쉬운 대에서도 함정이 갈림).', support: sup, against: ag, aux: { band_pct: pct } }); }

const res = { source: ['m1b-matrix.json', 'in/', 'solve-A/', 'solve-B/'], skipped_exams: SKIP, items_n: Object.keys(items).length,
  myths: out.map(o => ({ ...o, n_support: o.support.length, n_against: o.against.length, n_mixed: o.mixed?.length })) };
fs.writeFileSync(path.join(here, 'myths.json'), JSON.stringify(res, null, 1));
for (const o of res.myths) console.log(o.id, o.myth, 'S', o.n_support, 'A', o.n_against, o.mixed ? 'M ' + o.mixed.length : '', o.no_core ? 'nocore ' + o.no_core.length : '', o.aux ? JSON.stringify(o.aux).slice(0, 700) : '');
