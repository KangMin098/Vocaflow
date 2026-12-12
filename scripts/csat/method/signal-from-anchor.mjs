// scripts/csat/method/signal-from-anchor.mjs
// M1 4회(vocab v4.1): evidence.signal 은 사람 판단이 아니라 「기준 문장 번호(anchor_k)」에서 계산한다.
// 판단은 기준 문장 하나뿐이고, 표지 목록 · 차례 · 되풀이 판정식은 이 파일 하나에만 있다.
// export: signalOf(item, anchorK) · loadItem(id). 직접 실행하면 signal4/ · recheck4-* 의 anchor 로 다시 계산해 대조를 출력한다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DRAIN = path.join(ROOT, 'scripts/csat/bundle-drain');
const HOLDOUT1 = ['2026', 'M2706', 'M2609', '2019', 'M2106'];

export const FIXED = { 'R-CHART': '수치·항목', 'R-NOTICE': '수치·항목', 'R-REFER': '지시어', 'X-REFER': '지시어', 'R-GRAMMAR': '없음' };
export const LINK_TYPES = new Set(['R-ORDER', 'X-ORDER', 'R-INSERT', 'R-IRRELEVANT']);

// 글자 목록(소문자 · 낱말 경계). 거짓 일치를 막는 제외 꼴은 먼저 지운다.
const STRIP = [/\bso\s+that\b/g, /\bso\s+long\s+as\b/g, /\bso\s+(?=\w+\s+that\b)/g, /\bdo(ne|ing)?\s+so\b/g, /\bnot\s+to\s+mention\b/g, /\bno\s+longer\b/g, /\bthe\s+need\b/g, /\bneeds\b/g];
const L = {
  지시어: [/\b(this|these|those|such|they|them|their|he|him|his|she|her)\b/, /^\s*(that|it)\b/],
  '대조·전환': [/\b(however|but|yet|rather|instead|while|whereas|although|though|nevertheless|nonetheless|unlike|conversely)\b/, /\bon the contrary\b/, /\bin contrast\b/, /\bby contrast\b/, /\bon the other hand\b/],
  연결어: [/\b(thus|therefore|so|consequently|hence|moreover|also|similarly|likewise|because|accordingly|furthermore)\b/, /\bfor (example|instance)\b/, /\bas a result\b/, /\bin other words\b/, /\bthat is\b/, /\bin addition\b/, /\bin consequence\b/],
  부정어: [/\b(not|no|never|without|nor|hardly|only|little|cannot|none|nothing)\b/, /n't\b/],
  '판단·요청 표현': [/\b(must|should|need|ought|essential|crucial|critical|important|necessary|please|ask|asks|recommend|suggest|hope|request)\b/, /\bhave to\b/, /\bwould like\b/],
};
const ORDER = ['대조·전환', '연결어', '부정어', '판단·요청 표현'];
const STOP = new Set('about after again against among another around because before being between could during either every first other people should their there these those through under until where which while would without however thought things something someone'.split(' '));
const words = (s) => (s.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => w.length >= 6 && !STOP.has(w));
const stem = (w) => w.replace(/(ings|ing|ed|es|s|ly)$/, '');

export function signalOf(item, k) {
  if (FIXED[item.type_id]) return { signal: FIXED[item.type_id], marker: '' };
  const sent = item.sentences.find((s) => s.k === k);
  if (!sent) return { signal: null, marker: '' };
  let t = ' ' + sent.text.toLowerCase().replace(/[“”"’]/g, (c) => (c === '’' ? "'" : ' ')) + ' ';
  for (const re of STRIP) t = t.replace(re, ' ');
  // 관계사 that(명사 뒤 that) 은 지시어가 아니다 — 문장 첫머리 that/it 만 지시어로 본다.
  const order = LINK_TYPES.has(item.type_id) ? ['지시어', ...ORDER] : ORDER;
  for (const sig of order) for (const re of L[sig]) { const m = t.match(re); if (m) return { signal: sig, marker: m[0].trim() }; }
  // 되풀이: 기준 문장의 6자 이상 내용어(어간)가 다른 문장 둘 이상에 다시 나온다.
  const others = item.sentences.filter((s) => s.k !== k).map((s) => new Set(words(s.text).map(stem)));
  for (const w of new Set(words(sent.text).map(stem))) if (others.filter((o) => o.has(w)).length >= 2) return { signal: '되풀이', marker: w };
  return { signal: '없음', marker: '' };
}

const cache = {};
export function loadItem(id) {
  const ex = id.split('#')[0];
  if (HOLDOUT1.includes(ex)) throw new Error(`holdout: ${id}`);
  for (const p of [path.join(DRAIN, ex, 'input.json'), path.join(DRAIN, ex, 'src/input.json'), path.join(DRAIN, 'fast', ex, 'input.json')]) {
    if (!fs.existsSync(p)) continue;
    cache[p] ??= JSON.parse(fs.readFileSync(p, 'utf8')).items;
    const it = cache[p].find((x) => x.id === id);
    if (it?.sentences?.length) return it;
  }
  return null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const M = path.join(ROOT, 'apps/web/src/lib/csat/method');
  const s4 = {};
  for (const f of fs.readdirSync(path.join(M, 'signal4'))) Object.assign(s4, JSON.parse(fs.readFileSync(path.join(M, 'signal4', f), 'utf8')));
  const tot = [0, 0], nf = [0, 0], anc = [0, 0], pairs = {};
  for (const n of [1, 2, 3]) for (const r of JSON.parse(fs.readFileSync(path.join(M, `recheck4-${n}.json`), 'utf8')).items) {
    const it = loadItem(r.id); const a = s4[r.id]; if (!a) continue;
    const A = it ? signalOf(it, a.anchor_k).signal ?? a.signal : a.signal;
    const B = it ? signalOf(it, r.anchor_k).signal ?? r.signal : r.signal;
    const ok = A === B ? 1 : 0; tot[0] += ok; tot[1]++;
    if (!FIXED[r.type_id]) { nf[0] += ok; nf[1]++; if (a.anchor_k != null && r.anchor_k != null) { anc[1]++; anc[0] += a.anchor_k === r.anchor_k ? 1 : 0; } }
    if (!ok) pairs[`${A}|${B}`] = (pairs[`${A}|${B}`] ?? 0) + 1;
  }
  const p = ([a, b]) => ((100 * a) / b).toFixed(1);
  console.log(JSON.stringify({ all: tot, pct: p(tot), nonfixed: nf, nonfixedPct: p(nf), anchorSame: anc, anchorPct: p(anc) }));
  console.log(Object.entries(pairs).sort((x, y) => y[1] - x[1]).slice(0, 10));
}
