// scripts/lcp/sourcing/tools/harvest-frym.mjs
// Frontiers for Young Minds (kids.frontiersin.org) 목록·메타데이터 수확기 — 본문 저장 없음.
// 경로: sitemap.xml(robots.txt 가 지정) → 글 페이지마다 메타 파싱(요청 간 1.1초, Crawl-delay 없음).
// 인기 신호가 사이트에 없으므로 popularity_rank=null, 선정은 최신순 + 분야(섹션) 라운드로빈.
// 실행: node scripts/lcp/sourcing/tools/harvest-frym.mjs [--limit 1000] [--max-fetch 2100]
//  재실행 안전: tmp-frym/pages.jsonl 캐시에 이미 파싱한 글은 다시 받지 않는다. 끝나면 tmp 를 지운다(--keep-tmp 로 유지).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(HERE, '../runs/catalog');
const TMP = path.join(OUT_DIR, 'tmp-frym');
const CACHE = path.join(TMP, 'pages.jsonl');
const OUT = path.join(OUT_DIR, 'frym.jsonl');
const UA = 'VocaflowCatalog/1.0 (research)';
const BASE = 'https://kids.frontiersin.org';
const DELAY_MS = 1100;
const HARVESTED_AT = '2026-12-05';

const args = process.argv.slice(2);
const argVal = (k, d) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; };
const LIMIT = argVal('--limit', 1000);
const MAX_FETCH = argVal('--max-fetch', 2100);
const KEEP_TMP = args.includes('--keep-tmp');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function get(url) {
  const wait = last + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  for (let a = 0; a < 3; a++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.status === 200) return await res.text();
      if (res.status === 404) return null;
      if (res.status === 403 || res.status === 401) throw new Error(`blocked ${res.status} ${url}`);
    } catch (e) { if (String(e.message).startsWith('blocked')) throw e; }
    await sleep(3000 * (a + 1));
  }
  return null;
}

const decode = (s) => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const text = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const m1 = (h, re) => { const m = h.match(re); return m ? m[1] : null; };

function parse(url, h) {
  const doi = decodeURIComponent(url.split('/articles/')[1]);
  const title = m1(h, /<meta property="og:title" content="([^"]*)"/);
  const desc = m1(h, /<meta name="description" content="([^"]*)"/);
  const lang = m1(h, /<html[^>]*\slang="([^"]+)"/);
  const badges = h.match(/<div class="fulltext-badges-container">([\s\S]*?)<\/div>/);
  const b = badges ? badges[1] : '';
  const articleType = m1(b, /fulltext-badge article-type">([^<]*)</);
  const sections = [...b.matchAll(/<a href="\/articles\/([a-z0-9-]+)"[^>]*>\s*<span class="fulltext-badge"[^>]*>([^<]*)</g)].map((m) => ({ slug: m[1], name: decode(m[2]).trim() }));
  const pub = m1(b, /fulltext-date">Published:\s*([^<]*)</);
  // 저자·어린이 검토자: 첫 fulltext-metadata 블록들(본문 쪽) — Related Articles 타일과 구분된다.
  const metaStart = h.indexOf('fulltext-metadata');
  const metaEnd = h.indexOf('</aside>', metaStart);
  const meta = metaStart >= 0 ? h.slice(metaStart, metaEnd) : '';
  const revIdx = meta.indexOf('Young Reviewers');
  const authPart = revIdx >= 0 ? meta.slice(0, revIdx) : meta;
  const revPart = revIdx >= 0 ? meta.slice(revIdx) : '';
  const authors = [...authPart.matchAll(/data-event="fulltext-author"[\s\S]*?<span class="fulltext-person-name">([^<]*)</g)].map((m) => decode(m[1]).trim());
  const ages = [...revPart.matchAll(/<div class="person-age">Age:\s*(\d+)/g)].map((m) => Number(m[1]));
  const citation = (() => { const i = h.indexOf('>Citation</h3>'); if (i < 0) return null; const seg = h.slice(i + 14, i + 1500); const j = seg.search(/<h3|<\/div>\s*<div/); return text(j >= 0 ? seg.slice(0, j) : seg) || null; })();
  const copyright = m1(h, /(Copyright ©[^<]*)</);
  const licHref = m1(h, /href="(https?:\/\/creativecommons\.org\/[^"]+)"/);
  const licText = m1(h, /(Creative Commons Attribution[^<]*License[^<]*)</);
  return { url, doi, title: title && decode(title), desc: desc && decode(desc), lang, articleType: articleType && decode(articleType).trim(), sections, pub: pub && pub.trim(), authors, ages, citation, copyright: copyright && decode(copyright).trim(), licHref, licText: licText && decode(licText).trim() };
}

function licenseOf(p) {
  if (!p.licHref) return null;
  const m = p.licHref.match(/creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)/);
  if (!m) return null;
  return { license: `CC ${m[1].toUpperCase()} ${m[2]}`, url: p.licHref.replace(/^http:/, 'https:'), sa: m[1].includes('sa') };
}

function ageBand(ages) {
  if (!ages.length) return null;
  const max = Math.max(...ages);
  if (max <= 11) return '8-11';
  if (max <= 15) return '12-15';
  return null;
}

async function main() {
  fs.mkdirSync(TMP, { recursive: true });
  const robots = await get(`${BASE}/robots.txt`);
  if (robots && /Disallow:\s*\/articles/i.test(robots)) throw new Error('robots disallows /articles');
  const sm = await get(`${BASE}/sitemap.xml`);
  if (!sm) throw new Error('sitemap fetch failed');
  const urls = [...new Set([...sm.matchAll(/<loc>(https:\/\/kids\.frontiersin\.org\/articles\/10\.3389\/frym\.[^<]+)<\/loc>/g)].map((m) => m[1]))];
  // 최신순(DOI 연도 → 번호 내림차순)
  const key = (u) => { const m = u.match(/frym\.(\d{4})\.(\d+)/); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
  urls.sort((a, b) => { const x = key(a), y = key(b); return y[0] - x[0] || y[1] - x[1]; });
  console.log(`sitemap article urls: ${urls.length}`);

  const cache = new Map();
  if (fs.existsSync(CACHE)) for (const l of fs.readFileSync(CACHE, 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l); cache.set(r.url, r); }
  let fetched = 0, failed = 0;
  for (const u of urls.slice(0, MAX_FETCH)) {
    if (cache.has(u)) continue;
    const h = await get(u);
    if (!h) { failed++; continue; }
    const p = parse(u, h);
    cache.set(u, p);
    fs.appendFileSync(CACHE, JSON.stringify(p) + '\n');
    if (++fetched % 100 === 0) console.log(`fetched ${fetched}`);
  }
  console.log(`fetched new ${fetched}, failed ${failed}, cached ${cache.size}`);

  const pages = urls.map((u) => cache.get(u)).filter(Boolean);
  const excluded = { no_title: 0, non_english: 0 };
  const ok = [];
  for (const p of pages) {
    if (!p.title) { excluded.no_title++; continue; }
    ok.push(p);
  }
  // 분야 라운드로빈(각 분야 안은 최신순)
  const bySec = new Map();
  for (const p of ok) { const s = p.sections[0]?.name || '(none)'; if (!bySec.has(s)) bySec.set(s, []); bySec.get(s).push(p); }
  const picked = [];
  const queues = [...bySec.values()];
  while (picked.length < LIMIT && queues.some((q) => q.length)) for (const q of queues) { if (q.length && picked.length < LIMIT) picked.push(q.shift()); }

  const licCount = {};
  const rows = picked.map((p) => {
    const lic = licenseOf(p);
    const year = Number((p.pub || '').match(/(\d{4})/)?.[1]) || Number(p.doi.match(/frym\.(\d{4})/)?.[1]) || null;
    const author = p.authors.join(', ');
    const band = ageBand(p.ages);
    const lang = (p.lang || 'en').slice(0, 2);
    const cm = {
      content_type: 'article',
      doi: p.doi,
      article_type: p.articleType || null,
      sections: p.sections.map((s) => s.name),
      first_published_year: year,
      images_excluded: true,
      age_band: band,
      age_band_evidence: band ? `young reviewer ages on article page: ${p.ages.join(',')} (site gives no explicit age band; derived from max reviewer age)` : 'no young reviewer age on page',
      harvest: { signals: { young_reviewer_ages: p.ages, published: p.pub, popularity: 'none exposed by site' }, scopes: ['frym:newest-section-roundrobin'], harvested_at: HARVESTED_AT },
    };
    if (lic) {
      cm.license = lic.license;
      cm.license_url = lic.url;
      cm.license_evidence = `article page "Article information": "${p.copyright || ''}" + "${p.licText || 'Creative Commons Attribution License'}" linking ${p.licHref}`;
      cm.attribution_text = `"${p.title}" by ${author}, Frontiers for Young Minds, ${p.url}, licensed under ${lic.license} (${lic.url})`;
      if (lic.sa) cm.share_alike = true;
      licCount[lic.license] = (licCount[lic.license] || 0) + 1;
    } else licCount['(none → hold)'] = (licCount['(none → hold)'] || 0) + 1;
    if (p.citation) cm.citation = p.citation;
    return {
      source: 'frym', source_id: p.doi, title: p.title, author, author_birth_year: null, author_death_year: null,
      language: lang, genre: 'science', subjects: p.sections.map((s) => s.name), popularity_rank: null,
      cover_url: null, source_url: p.url, published_year: year, word_count: null,
      description: p.desc ? (p.desc.length > 300 ? p.desc.slice(0, 297) + '...' : p.desc) : null,
      est_v_level: null, curation_meta: cm,
    };
  });
  fs.writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const secCount = {}; for (const r of rows) { const s = r.subjects[0] || '(none)'; secCount[s] = (secCount[s] || 0) + 1; }
  const bandCount = {}; for (const r of rows) { const b = r.curation_meta.age_band || 'null'; bandCount[b] = (bandCount[b] || 0) + 1; }
  console.log(JSON.stringify({ rows: rows.length, pages_parsed: pages.length, excluded, licCount, secCount, bandCount, langs: [...new Set(rows.map((r) => r.language))] }, null, 1));
  if (!KEEP_TMP) fs.rmSync(TMP, { recursive: true, force: true });
}
main().catch((e) => { console.error(e); process.exit(1); });
