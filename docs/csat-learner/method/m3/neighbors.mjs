// docs/csat-learner/method/m3/neighbors.mjs
// 옆 유형 대조 — item-design.json 분포 + 허용 회차 input.json 선지 꼴을 센다.
// 1차 holdout(2026·M2706·M2609·2019·M2106)은 열지 않고, 2차 후보(2023·M2409·2018)는 세지 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const BLOCK = new Set(['2026', 'M2706', 'M2609', '2019', 'M2106', '2023', 'M2409', '2018']);
const design = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps/web/src/lib/csat/method/item-design.json'), 'utf8'));
const items = Object.entries(design.items).filter(([id]) => !BLOCK.has(id.split('#')[0]));

// 선지 읽기(허용 회차만)
const choicesById = {};
for (const ex of design.exams) {
  if (BLOCK.has(ex)) continue;
  let p = path.join(ROOT, 'scripts/csat/bundle-drain', ex, 'input.json');
  if (!fs.existsSync(p)) p = path.join(ROOT, 'scripts/csat/bundle-drain', ex, 'src/input.json');
  if (!fs.existsSync(p)) continue;
  for (const it of JSON.parse(fs.readFileSync(p, 'utf8')).items || []) choicesById[it.id] = it;
}

const SETS = {
  A: ['R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE', 'R-CLAIM', 'R-PURPOSE'],
  B: ['R-BLANK', 'R-SUMMARY', 'R-IMPLY'],
  C: ['R-ORDER', 'R-INSERT', 'R-IRRELEVANT'],
  D: ['R-FACT', 'X-FACT', 'R-NOTICE', 'R-CHART'],
};

const hangul = (s) => /[가-힣]/.test(s);
function form(c) {
  const s = String(c).trim();
  if (/\?$/.test(s)) return '물음';
  if (hangul(s)) {
    if (/(려고|위해)$/.test(s)) return '목적어미';
    if (/(다|한다|해야 한다)\.?$/.test(s)) return '한문장';
    return '명사구';
  }
  if (/^\(?[A-D]\)?\s*[-–]/.test(s) || /\(A\)/.test(s)) return '배열';
  if (/[:!]/.test(s)) return '은유·콜론';
  if (/^[a-z]/.test(s) && !/\b(is|are|was|were|can|will|has|have|do|does|should)\b/.test(s)) return '영어구';
  if (/\b(is|are|was|were|can|will|has|have|do|does|should|may|must)\b/.test(s)) return '영어문장';
  return '영어 제목꼴';
}
const top = (m, k = 3) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, k);
const inc = (m, k) => (m[k] = (m[k] || 0) + 1);

const out = {};
for (const [set, types] of Object.entries(SETS)) {
  for (const t of types) {
    const rows = items.filter(([, v]) => v.type_id === t);
    const what = {}, how = {}, lure = {}, keep = {}, fm = {}, lang = { ko: 0, en: 0, other: 0 };
    let chN = 0, lenSum = 0, ansMoreAbstract = 0, ansN = 0;
    for (const [id, v] of rows) {
      inc(what, v.answer_make?.what ?? '?');
      inc(how, v.answer_make?.how ?? '?');
      for (const l of Object.values(v.lures || {})) { inc(lure, l.change); inc(keep, l.keep); }
      const c = choicesById[id];
      if (c?.choices) {
        for (const ch of c.choices) {
          chN++; lenSum += String(ch).length;
          const f = form(ch); inc(fm, f);
          if (hangul(ch)) lang.ko++; else if (/[A-Za-z]/.test(ch)) lang.en++; else lang.other++;
        }
        ansN++;
      }
    }
    const lureN = Object.values(lure).reduce((a, b) => a + b, 0);
    out[t] = {
      set, n: rows.length, with_choices: ansN,
      lang, form: fm, avg_len: chN ? +(lenSum / chN).toFixed(1) : 0,
      what: top(what, 4), how: top(how, 3), lure_top: top(lure, 4), lure_n: lureN, keep_top: top(keep, 2),
    };
  }
}
const dst = path.join(path.dirname(fileURLToPath(import.meta.url)), 'neighbors.counts.json');
fs.writeFileSync(dst, JSON.stringify(out, null, 1));
for (const [t, o] of Object.entries(out)) console.log(t, JSON.stringify(o));
