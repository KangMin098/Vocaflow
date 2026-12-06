// scripts/lcp/sourcing/tools/harvest-oecd.mjs
// OECD 짧은 출판물(정책 요약·교육 스포트라이트 등) 카탈로그 수확 — 목록·메타데이터만.
// oecd.org · oecd-ilibrary.org 는 robots 허용 경로도 Cloudflare 챌린지(403)로 막혀 있어(우회 금지)
// 항목 페이지의 라이선스 표기를 직접 읽을 수 없다. 메타데이터는 Crossref 공개 API(DOI prefix 10.1787)에서 얻는다.
// 라이선스: Crossref 항목에 creativecommons 라이선스 필드가 있고 발행일이 2024-07-01 이후일 때만 license 를 적는다.
// 그 밖에는 license 키를 빼고 rights_hold_reason 을 남긴다(→ hold). 2024-07-01 이전 발행은 언제나 license 생략.
// 실행: node scripts/lcp/sourcing/tools/harvest-oecd.mjs [--limit 200]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'VocaflowCatalog/1.0 (research)';
const DELAY_MS = 1100;
const HARVESTED_AT = '2026-12-05';
const CUTOFF = '2024-07-01';
const argv = process.argv.slice(2);
const LIMIT = argv.includes('--limit') ? Number(argv[argv.indexOf('--limit') + 1]) : 200;
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../runs/catalog/oecd.jsonl');
// 청소년이 읽을 만한 짧은 요약형 시리즈(우선순위 순)
const SERIES = [
  'OECD Education Spotlights', 'Education Indicators in Focus', 'PISA in Focus', 'OECD Education Policy Perspectives',
  'OECD Policy Briefs', 'OECD Policy Insights on Well-being, Inclusion and Equal Opportunity', 'OECD Net Zero+ Policy Papers',
];
const SELECT = 'DOI,title,subtitle,type,license,published,container-title,page,abstract,author,URL,is-referenced-by-count,subject';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function getJson(url) {
  const wait = last + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  let res;
  for (let attempt = 0; attempt < 6; attempt++) {
    res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.status !== 429 && res.status < 500) break;
    await sleep(5000 * 2 ** attempt); // 429/5xx → 지수 대기
  }
  last = Date.now();
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}
const strip = (s) => (s || '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const clip = (s) => (s && s.length > 300 ? s.slice(0, 297) + '…' : s || null);
const ymd = (p) => { const d = p?.['date-parts']?.[0] || []; return d[0] ? `${d[0]}-${String(d[1] || 1).padStart(2, '0')}-${String(d[2] || 1).padStart(2, '0')}` : null; };

const items = []; const seen = new Set();
function take(got) {
  for (const it of got) {
    const series = (it['container-title'] || [])[0];
    if (!SERIES.includes(series)) continue;
    if (!/-en$/i.test(it.DOI)) continue; // 영어판만
    if (seen.has(it.DOI)) continue;
    seen.add(it.DOI); items.push({ ...it, _series: series });
  }
}
async function scan(params, maxPages) {
  let cursor = '*';
  for (let page = 0; page < maxPages; page++) {
    const j = await getJson(`https://api.crossref.org/works?${new URLSearchParams({ ...params, rows: '100', select: SELECT, cursor })}`);
    const got = j.message.items || [];
    take(got);
    cursor = j.message['next-cursor'];
    if (got.length < 100 || !cursor) break;
  }
}
// A) 컷오프 이후 OECD 전 DOI 를 훑어 대상 시리즈만
await scan({ filter: `prefix:10.1787,from-pub-date:${CUTOFF}` }, 60);
console.log(`after-cutoff candidates: ${items.length}`);
// B) 부족하면 시리즈 이름 검색으로 컷오프 이전 항목 보충(license 생략 → hold)
for (const series of SERIES) {
  if (items.length >= LIMIT * 2) break;
  await scan({ filter: 'prefix:10.1787', 'query.container-title': series }, 5);
  console.log(`${series}: total ${items.length}`);
}

// 발행일 최신순 · 컷오프 이후 우선
items.sort((a, b) => (ymd(b.published) || '').localeCompare(ymd(a.published) || ''));
const after = items.filter((i) => (ymd(i.published) || '') >= CUTOFF);
const before = items.filter((i) => (ymd(i.published) || '') < CUTOFF);
const pick = [...after, ...before].slice(0, LIMIT);
const byCites = [...pick].sort((a, b) => (b['is-referenced-by-count'] || 0) - (a['is-referenced-by-count'] || 0));
const stat = { after_cutoff: 0, before_cutoff: 0, license_from_crossref: 0 };
const rows = pick.map((it) => {
  const date = ymd(it.published);
  const year = date ? +date.slice(0, 4) : null;
  const isAfter = (date || '') >= CUTOFF;
  isAfter ? stat.after_cutoff++ : stat.before_cutoff++;
  const cc = (it.license || []).find((l) => /creativecommons\.org\/licenses\/by\//i.test(l.URL || ''));
  const title = [strip((it.title || [])[0]), strip((it.subtitle || [])[0])].filter(Boolean).join(': ');
  const authors = (it.author || []).map((a) => a.name || [a.given, a.family].filter(Boolean).join(' ')).filter(Boolean);
  const author = authors.join(', ') || 'OECD';
  const url = `https://doi.org/${it.DOI}`;
  let licBlock;
  if (isAfter && cc) {
    stat.license_from_crossref++;
    const ver = (cc.URL.match(/by\/([\d.]+)/) || [])[1];
    licBlock = { license: `CC BY ${ver}`, license_url: cc.URL, license_evidence: `Crossref API license 필드(${cc.URL}, content-version ${cc['content-version'] || '?'}) · 발행 ${date} ≥ ${CUTOFF}` };
  } else {
    licBlock = { rights_hold_reason: isAfter
      ? `발행 ${date}(≥${CUTOFF})이나 항목 라이선스 표기 미확인 — oecd.org/oecd-ilibrary 항목 페이지 Cloudflare 챌린지(403), Crossref license 필드 없음`
      : `발행 ${date}(<${CUTOFF}) — OECD CC BY 4.0 전환 이전 출판물` };
  }
  return {
    source: 'oecd', source_id: it.DOI, title, author, author_birth_year: null, author_death_year: null,
    language: 'en', genre: 'policy brief', subjects: [it._series, ...(it.subject || [])], popularity_rank: byCites.indexOf(it) + 1,
    cover_url: null, source_url: url, published_year: year, word_count: null, description: clip(strip(it.abstract)), est_v_level: null,
    curation_meta: {
      ...licBlock,
      attribution_text: `"${title}" by ${author}, OECD, ${url}${licBlock.license ? `, licensed under ${licBlock.license} (${licBlock.license_url})` : ''}`,
      content_type: 'article', series: it._series, pages: it.page || null, first_published_year: year, images_excluded: true,
      harvest: { signals: { crossref_cited_by: it['is-referenced-by-count'] ?? null, published: date }, scopes: [`oecd:crossref-short-series`], harvested_at: HARVESTED_AT },
    },
  };
});
fs.writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.log(JSON.stringify({ out: OUT, candidates: items.length, rows: rows.length, ...stat }));
