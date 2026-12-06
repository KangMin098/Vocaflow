// scripts/lcp/sourcing/tools/harvest-futurity.mjs
// Futurity(futurity.org) 카탈로그 수확기 — WP REST 는 401 이라 공개 RSS(/feed/?paged=N, 10건/쪽)를 읽는다.
// 최근 3년 구간에서 쪽을 고르게 건너뛰며 받아 시기를 넓히고, 주 카테고리별 상한으로 주제를 섞는다.
// 본문(content:encoded)은 글자수 계산에만 쓰고 저장하지 않는다.
// 라이선스 근거: 글 페이지에는 표기가 없고 사이트 About 페이지 「Republishing Futurity Content」 문구뿐이다(사이트 수준).
// 사용: node scripts/lcp/sourcing/tools/harvest-futurity.mjs [--limit 600]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'VocaflowCatalog/1.0 (research)';
const FEED = 'https://www.futurity.org/feed/';
const ABOUT = 'https://www.futurity.org/about/';
const HARVESTED_AT = '2026-12-05';
const CUTOFF = '2023-12-05';
const DELAY_MS = 1100;
const argLimit = process.argv.indexOf('--limit');
const LIMIT = argLimit > 0 ? Number(process.argv[argLimit + 1]) : 600;
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../runs/catalog/futurity.jsonl');
const EXCLUDE = /\b(gore|sexual|porn|pornography|adult content)\b/i;
const SECTIONS = ['Science and Technology', 'Health and Medicine', 'Society and Culture', 'Environment', 'Earth and Space'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) =>
  String(s ?? '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const strip = (h) => decode(String(h ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const cdata = (s) => (s ?? '').replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '');
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)); return m ? cdata(m[1].trim()) : null; };

async function getText(url) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return res.text();
    if (res.status === 404) return null;
    await sleep(3000);
  }
  return null;
}

function parse(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, x]) => {
    const link = decode(tag(x, 'link') ?? '').split('?')[0];
    const guid = tag(x, 'guid') ?? '';
    const creator = strip(tag(x, 'dc:creator'));
    const cats = [...x.matchAll(/<category>([\s\S]*?)<\/category>/g)].map((m) => strip(cdata(m[1])));
    const body = strip((tag(x, 'content:encoded') ?? '').replace(/<p>The post <a[\s\S]*$/, ''));
    return {
      id: (guid.match(/\?p=(\d+)/) || [])[1] ?? link,
      title: strip(tag(x, 'title')), link, date: new Date(tag(x, 'pubDate')).toISOString(), creator, cats,
      desc: strip(tag(x, 'description')).slice(0, 300) || null, wc: body ? body.split(' ').length : null,
    };
  });
}

// 1) 사이트 수준 라이선스 문구 확인
const aboutText = strip(await getText(ABOUT));
const licSentence = (aboutText.match(/All of Futurity[’']s articles can be republished under the Creative Commons[^.]*\./) || [])[0] ?? null;
await sleep(DELAY_MS);

// 2) 3년 경계 쪽 번호를 이분 탐색
const pageDate = async (n) => { const x = await getText(`${FEED}?paged=${n}`); await sleep(DELAY_MS); const it = x ? parse(x) : []; return it.length ? it[it.length - 1].date : null; };
let lo = 1, hi = 2;
while (true) { const d = await pageDate(hi); if (!d || d < CUTOFF) break; lo = hi; hi *= 2; }
while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); const d = await pageDate(mid); if (d && d >= CUTOFF) lo = mid; else hi = mid; }
const lastPage = lo;
console.log(`3년 구간 마지막 쪽 ≈ ${lastPage}`);

// 3) 쪽을 고르게 건너뛰며 수집(목표의 약 2배) → 카테고리 상한으로 고르기
const wantPages = Math.min(lastPage, Math.ceil((LIMIT * 2) / 10));
const step = lastPage / wantPages;
const pool = new Map();
let excludedAdult = 0;
for (let i = 0; i < wantPages; i++) {
  const n = Math.max(1, Math.round(1 + i * step));
  const x = await getText(`${FEED}?paged=${n}`);
  await sleep(DELAY_MS);
  if (!x) continue;
  for (const it of parse(x)) {
    if (it.date < CUTOFF || pool.has(it.id)) continue;
    if (EXCLUDE.test(it.cats.join(' ')) ) { excludedAdult++; continue; }
    pool.set(it.id, it);
  }
  if (i % 20 === 0) console.log(`page ${n}: pool ${pool.size}`);
}
const items = [...pool.values()];
const sectionOf = (it) => SECTIONS.find((s) => it.cats.includes(s)) ?? 'Other';
const bySec = {};
for (const it of items) (bySec[sectionOf(it)] ??= []).push(it);
// 라운드로빈으로 섹션을 번갈아 고른다(각 섹션 안에서는 시기순 분산 유지)
const picked = [];
const queues = Object.values(bySec).map((a) => a.slice());
while (picked.length < LIMIT && queues.some((q) => q.length)) for (const q of queues) { if (q.length && picked.length < LIMIT) picked.push(q.shift()); }
picked.sort((a, b) => (a.date < b.date ? 1 : -1));

const LIC_URL = 'https://creativecommons.org/licenses/by/4.0/';
const rows = picked.map((it) => {
  const [person, inst] = it.creator.includes(' - ') ? it.creator.split(' - ').map((s) => s.trim()) : [null, it.creator];
  const author = person ?? inst ?? null;
  const year = Number(it.date.slice(0, 4));
  const meta = {
    content_type: 'article', images_excluded: true, first_published_year: year,
    institution: inst ?? null,
    harvest: { signals: { pub_date: it.date, section: sectionOf(it) }, scopes: ['futurity:rss-3y-spread'], harvested_at: HARVESTED_AT },
  };
  if (licSentence) {
    meta.license = 'CC BY 4.0';
    meta.license_url = LIC_URL;
    meta.license_evidence = `사이트 수준만: ${ABOUT} 「${licSentence}」(버전 4.0·저작자표시 조건 명시, 글 페이지 자체에는 라이선스 표기 없음)`;
    meta.attribution_text = `"${it.title}" by ${author ?? 'Futurity'}, Futurity, ${it.link}, licensed under CC BY 4.0 (${LIC_URL})`;
  } else {
    meta.rights_hold_reason = 'About 페이지 라이선스 문구 확인 실패';
  }
  return {
    source: 'futurity', source_id: String(it.id).replace(/^https?:\/\/(www\.)?futurity\.org\//, '').replace(/\/$/, ''), title: it.title, author,
    author_birth_year: null, author_death_year: null, language: 'en', genre: 'article',
    subjects: it.cats.filter((c) => c !== 'Featured'), popularity_rank: null, cover_url: null,
    source_url: it.link, published_year: year, word_count: it.wc, description: it.desc, est_v_level: null, curation_meta: meta,
  };
});
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
const secDist = {}; for (const r of rows) secDist[r.curation_meta.harvest.signals.section] = (secDist[r.curation_meta.harvest.signals.section] ?? 0) + 1;
console.log(JSON.stringify({ rows: rows.length, pool: items.length, sections: secDist, excludedAdult, licenseFound: !!licSentence, out: OUT }));
