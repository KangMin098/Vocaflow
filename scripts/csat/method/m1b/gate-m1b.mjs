// scripts/csat/method/m1b/gate-m1b.mjs
// M1b 관문(INBOX 2026-12-06 11:45): 두 라벨 조(label-A · label-B) 사이 유형별 일치율 ≥75% · 참 진술 칸 밖 한 값 ≤70%
// (빈칸·요지·주제·제목·요약 how ≤60%) · lures 한 값 ≤15% · type_defaults 0 · 난도 축(문항 번호대) 분포.
// 2차 예비 후보(2023 · M2409 · 2018)와 도표 미확인 문항은 분포 · 관문에서 뺀다. label0-* 가 있으면 새어 든 낱말 라벨과 일치율을 대조한다.
// 실행: node scripts/csat/method/m1b/gate-m1b.mjs [--json out.json]  (읽기만 · 재실행 안전)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const HOLD2 = new Set(['2023', 'M2409', '2018']);
const HOW60 = new Set(['R-BLANK', 'X-BLANK', 'R-GIST', 'R-TOPIC', 'R-TITLE', 'X-TITLE', 'R-SUMMARY']);
const vocab = JSON.parse(fs.readFileSync(path.join(D, process.env.M1B_VOCAB ?? 'vocab-m1b-v2.label.json'), 'utf8'));
// 11:45 4-②: 정말 한 꼴이면 문항 12개 근거 — single_form_evidence(≥12 id)가 있는 (유형, 낱말)은 한 값 비율 관문에서 뺀다.
const FULL = JSON.parse(fs.readFileSync(path.join(D, (process.env.M1B_VOCAB ?? 'vocab-m1b-v2.label.json').replace('.label', '')), 'utf8'));
const EXEMPT = new Set();
for (const [f, fd] of Object.entries(FULL.fields)) for (const [w, wd] of Object.entries(fd.words ?? {})) { const e = wd?.single_form_evidence; if (!e) continue;
  if (Array.isArray(e.items)) { if (e.items.length >= 12) for (const t of wd.types ?? Object.keys(fd.by_type ?? {})) EXEMPT.add(`${t}|${f}|${w}`); }
  else for (const [t, x] of Object.entries(e)) if ((x?.items?.length ?? 0) >= 12) EXEMPT.add(`${t}|${f}|${w}`); }
const TRUE_V = new Set(vocab.fields.lures.true_statement_values);
const BANDS = [[18, 24], [29, 30], [31, 34], [35, 40], [41, 45]];
const band = (n) => { const b = BANDS.find(([a, z]) => n >= a && n <= z); return b ? `${b[0]}~${b[1]}` : '25~28'; };
const UNV = '도표 미확인';

const load = (dir) => Object.fromEntries(fs.existsSync(path.join(D, dir)) ? fs.readdirSync(path.join(D, dir)).filter((f) => f.endsWith('.json')).map((f) => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(D, dir, f), 'utf8'))]) : []);
const meta = {};
for (const f of fs.readdirSync(path.join(D, 'in'))) if (f.endsWith('.json')) for (const it of JSON.parse(fs.readFileSync(path.join(D, 'in', f), 'utf8')).items) meta[it.id] = { type: it.type_id, no: it.no };

const mains = (c) => (c == null ? [] : [].concat(c.main ?? []).filter(Boolean));
const alls = (c) => (c == null ? [] : [...mains(c), ...[].concat(c.sub ?? []).filter(Boolean)]);
const entryKey = (e) => (e?.main ? `${e.main.where}|${e.main.settle}` : null);
const meet = (a, b) => a.some((x) => b.includes(x));
// 엄격: 주 값이 같다(must_do 는 주 집합이 같다) · 너그러움: 한쪽 주 값이 다른 쪽 주+부에 있다(주+부 허용 — 11:45 5항).
function agree(field, x, y) {
  if (field === 'entry') { const a = entryKey(x), b = entryKey(y); return a === null && b === null ? null : [a === b, a === b || Boolean(x?.main && y?.main && x.main.where === y.main.where)]; }
  const a = mains(x), b = mains(y);
  if (!a.length && !b.length) return null;
  const strict = field === 'must_do' ? a.length === b.length && a.every((v) => b.includes(v)) : a[0] === b[0];
  return [strict, strict || meet(a, alls(y)) || meet(b, alls(x))];
}

function run(LA, LB, { exclHold = true } = {}) {
  const T = {}; const add = (t) => (T[t] ??= { items: 0, fields: {}, dist: {}, band: {}, overlap: 0, other: 0 });
  for (const ex of Object.keys(LA)) {
    if (!LB[ex] || (exclHold && HOLD2.has(ex))) continue;
    for (const [id, a] of Object.entries(LA[ex].items)) {
      const b = LB[ex].items[id]; const m = meta[id]; if (!b || !m) continue;
      if (a.chart_unverified || b.chart_unverified) continue;
      const t = add(m.type); t.items++;
      const bd = (t.band[band(m.no)] ??= { items: 0, must_do: {}, lures: {} }); bd.items++;
      let split = false;
      for (const f of ['entry', 'must_do', 'how', 'signal']) {
        const r = agree(f, a[f], b[f]); if (!r) continue;
        const s = (t.fields[f] ??= [0, 0, 0]); s[0] += r[0]; s[1] += r[1]; s[2]++; if (!r[0]) split = true;
      }
      for (const k of new Set([...Object.keys(a.lures ?? {}), ...Object.keys(b.lures ?? {})])) {
        const x = a.lures?.[k], y = b.lures?.[k]; if (!x || !y) continue;
        if (TRUE_V.has(x.main) && TRUE_V.has(y.main)) continue;
        const r = agree('lures', x, y); if (!r) continue;
        const s = (t.fields.lures ??= [0, 0, 0]); s[0] += r[0]; s[1] += r[1]; s[2]++; if (!r[0]) split = true;
      }
      if (split) t.overlap++;
      // 분포(두 조 라벨을 모두 센다 — 주 값만)
      for (const L of [a, b]) {
        for (const f of ['must_do', 'how', 'signal']) for (const v of f === 'must_do' ? mains(L[f]) : mains(L[f]).slice(0, 1)) {
          if (v === UNV) continue; if (String(v).startsWith('기타')) t.other++;
          const d = ((t.dist[f] ??= { n: 0, v: {} })); d.v[v] = (d.v[v] ?? 0) + 1;
          if (f === 'must_do') bd.must_do[v] = (bd.must_do[v] ?? 0) + 1;
        }
        for (const f of ['must_do', 'how', 'signal']) if (mains(L[f]).length && mains(L[f])[0] !== UNV) (t.dist[f] ??= { n: 0, v: {} }).n++;
        for (const x of Object.values(L.lures ?? {})) {
          if (!x?.main || TRUE_V.has(x.main) || x.main === UNV) continue; if (String(x.main).startsWith('기타')) t.other++;
          const d = (t.dist.lures ??= { n: 0, v: {} }); d.n++; d.v[x.main] = (d.v[x.main] ?? 0) + 1;
          bd.lures[x.main] = (bd.lures[x.main] ?? 0) + 1;
        }
      }
    }
  }
  return T;
}

const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);
function judge(T) {
  const out = {};
  for (const [t, s] of Object.entries(T).sort()) {
    const fails = []; const agreeOut = {}; const top = {};
    for (const [f, [st, le, n]] of Object.entries(s.fields)) {
      agreeOut[f] = { strict: pct(st, n), lenient: pct(le, n), n };
      // 관문 2회부터 lures 는 주 값끼리만 비교해 판정한다(부값 규칙이 거칠어 주+부는 참고값).
      const judged = f === 'lures' ? pct(st, n) : pct(le, n);
      if (judged < 75) fails.push(`일치 ${f} ${judged}`);
    }
    for (const [f, d] of Object.entries(s.dist)) {
      const [v, c] = Object.entries(d.v).sort((x, y) => y[1] - x[1])[0] ?? [null, 0];
      const denom = f === 'must_do' ? s.items * 2 : d.n; // must_do: (문항×조) 중 그 낱말이 주에 나온 비율
      const share = pct(c, denom); top[f] = { value: v, share, values: Object.keys(d.v).length };
      const lim = f === 'lures' ? 15 : f === 'how' && HOW60.has(t) ? 60 : 70;
      if (share > lim && !EXEMPT.has(`${t}|${f}|${v}`) && !(t === 'R-GRAMMAR' || t === 'R-CHART' || t === 'R-NOTICE')) fails.push(`${f} 한 값 ${share}>${lim}`);
    }
    out[t] = { items: s.items, agree: agreeOut, top, overlap_items: s.overlap, other_labels: s.other, fails, band: Object.fromEntries(Object.entries(s.band).map(([b, x]) => [b, { items: x.items, must_do_top: Object.entries(x.must_do).sort((p, q) => q[1] - p[1]).slice(0, 3), lures_top: Object.entries(x.lures).sort((p, q) => q[1] - p[1]).slice(0, 3) }])) };
  }
  return out;
}

// type_defaults 0: 라벨 파일에 type_defaults 흔적 · 낱말 밖 값이 없는지
let defaults = 0, unknown = 0;
const names = new Set(['entry', 'must_do', 'how', 'lures', 'signal'].flatMap((f) => Object.keys(vocab.fields[f].words ?? {})));
for (const f of ['where', 'settle']) for (const k of Object.keys(vocab.fields.entry[f] ?? {})) names.add(k);
const LP = process.env.M1B_LABEL ?? 'label'; // label(v1 라벨) · label2(v2 라벨)
const LA = load(`${LP}-A`), LB = load(`${LP}-B`);
for (const L of [...Object.values(LA), ...Object.values(LB)]) for (const it of Object.values(L.items)) {
  if (JSON.stringify(it).includes('type_default')) defaults++;
  for (const f of ['how', 'signal']) for (const v of alls(it[f])) if (v !== UNV && !String(v).startsWith('기타') && !names.has(v)) unknown++;
}

const res = { vocab: process.env.M1B_VOCAB ?? 'vocab-m1b-v2.label.json', exempt: [...EXEMPT], files: { A: Object.keys(LA).length, B: Object.keys(LB).length }, excluded_holdout2: [...HOLD2], type_defaults: defaults, unknown_values: unknown, by_type: judge(run(LA, LB)) };
const L0A = load('label0-A'), L0B = load('label0-B');
if (Object.keys(L0A).length) {
  const cmp = (X, Y) => { const T = run(X, Y, { exclHold: false }); let s = 0, n = 0; for (const t of Object.values(T)) for (const [, l, k] of Object.values(t.fields)) { s += l; n += k; } return pct(s, n); };
  const same = Object.fromEntries(Object.keys(L0A).filter((e) => LA[e] && LB[e]).map((e) => [e, LA[e]]));
  const sameB = Object.fromEntries(Object.keys(same).map((e) => [e, LB[e]]));
  res.leak_compare = { exams: Object.keys(same), leaky_label0_agree: cmp(L0A, L0B), clean_agree: cmp(same, sameB) };
}
const pass = Object.entries(res.by_type).filter(([, v]) => !v.fails.length).map(([t]) => t);
res.summary = { types: Object.keys(res.by_type).length, pass, fail: Object.fromEntries(Object.entries(res.by_type).filter(([, v]) => v.fails.length).map(([t, v]) => [t, v.fails])) };
const oi = process.argv.indexOf('--json');
if (oi > 0) fs.writeFileSync(process.argv[oi + 1], JSON.stringify(res, null, 1) + '\n');
console.log(JSON.stringify({ files: res.files, type_defaults: defaults, unknown_values: unknown, leak_compare: res.leak_compare, summary: res.summary }, null, 1));
