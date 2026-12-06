// scripts/lcp/sourcing/tools/harvest-pressbooks-directory.mjs
// Pressbooks 도서 목록(메타데이터만) 수확기 — runs/catalog/pressbooks-directory.jsonl 을 만든다.
//
// 경로: pressbooks.directory 의 Algolia 검색 키는 referer 제한(403 "Method not allowed with this referer")이라
// 쓰지 않는다(우회 금지). 대신 Pressbooks 네트워크가 공개하는 카탈로그 REST
// `/wp-json/pressbooks/v2/books`(schema.org Book 메타 · 책별 license.code/url)를 읽는다.
// 403 을 주는 네트워크(ecampusontario · uen · openoregon · pressbooks.pub · open.lib.umn.edu · kpu · lib.vt.edu)는 건너뛴다.
// 본문은 받지 않는다. 요청 간 1.1초. source_id = "<host>/<book-path>"(기존 pressbooks 행과 같은 규칙).
// 사용: node --tls-max-v1.2 scripts/lcp/sourcing/tools/harvest-pressbooks-directory.mjs [--limit 150]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, '../runs/catalog/pressbooks-directory.jsonl');
const UA = 'VocaflowCatalog/1.0 (research)';
const NETWORKS = ['opentextbc.ca', 'pressbooks.bccampus.ca', 'pressbooks.library.torontomu.ca'];
const HARVESTED_AT = '2026-12-05';
const limitArg = process.argv.indexOf('--limit');
const LIMIT = limitArg > 0 ? Number(process.argv[limitArg + 1]) : 150;

const LICENSES = {
  'CC BY': { label: 'CC BY', sa: false },
  'CC BY-SA': { label: 'CC BY-SA', sa: true },
  'CC0': { label: 'CC0 1.0', sa: false },
  'public-domain': { label: 'Public domain', sa: false },
  'Public Domain': { label: 'Public domain', sa: false },
};
// Thema 주제 코드 접두 → 장르(교양·글쓰기·역사·심리·과학 입문)
const THEMA = [
  [/^CB/, 'Writing & Language'], [/^CJ/, 'Writing & Language'], [/^D/, 'Literature & Writing'],
  [/^N/, 'History'], [/^JM/, 'Psychology'], [/^JH/, 'Sociology'], [/^JB/, 'Society & Culture'],
  [/^QD/, 'Philosophy'], [/^G/, 'General Knowledge'], [/^P/, 'Science'], [/^RB/, 'Earth Science'],
  [/^RN/, 'Environment'], [/^JP/, 'Politics'], [/^KC/, 'Economics'], [/^A/, 'Arts'],
];
const KEYWORD = [
  [/writ|composition|rhetoric|english|literature|grammar|reading/i, 'Writing & Language'],
  [/histor/i, 'History'], [/psycholog/i, 'Psychology'], [/sociolog|anthropolog/i, 'Sociology'],
  [/philosoph|ethic/i, 'Philosophy'],
  [/biolog|chemistr|physics|astronom|geolog|earth|science|ecolog|environment/i, 'Science'],
  [/econom/i, 'Economics'], [/politic/i, 'Politics'], [/art|music/i, 'Arts'],
];
const EXCLUDE = /nursing|clinical|accounting|calculus|algebra|statistics|programming|engineering|trades|welding|electrical|carpentry|anatomy|pharmac|finance|marketing|management|business|law\b|french|spanish|mandarin|cree|cuisine|cook/i;
const ADULT = /\b(sex|sexual|erotic|gore)\b/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (h) => (h || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

async function getPage(host, page) {
  const url = `https://${host}/wp-json/pressbooks/v2/books?per_page=10&page=${page}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!res.ok) return { status: res.status, items: [], pages: 0 };
  return { status: 200, items: await res.json(), pages: Number(res.headers.get('x-wp-totalpages') || 0) };
}

function genreOf(m) {
  for (const a of m.about || []) for (const [re, g] of THEMA) if (a.identifier && re.test(a.identifier)) return g;
  const hay = [m.keywords, ...(m.about || []).map((a) => a.name)].join(' ');
  for (const [re, g] of KEYWORD) if (re.test(hay)) return g;
  return null;
}

function toRow(host, book) {
  const m = book.metadata || {};
  const lic = m.license || {};
  const L = LICENSES[lic.code];
  const link = book.link;
  const path = new URL(link).pathname.replace(/^\/|\/$/g, '');
  const authors = (m.author || []).map((a) => a.name).filter(Boolean).join(', ');
  const year = Number(m.copyrightYear) || (m.datePublished ? Number(m.datePublished.slice(0, 4)) : null) || null;
  const subjects = [...new Set([...(m.about || []).map((a) => a.name), ...String(m.keywords || '').split(',').map((s) => s.trim())].filter(Boolean))].slice(0, 12);
  const desc = strip(m.disambiguatingDescription || m.description).slice(0, 300) || null;
  const licenseUrl = lic.url || null;
  const curation = {
    license: L.label + (L.label !== 'Public domain' && licenseUrl && /\/(\d\.\d)\//.test(licenseUrl) ? ' ' + licenseUrl.match(/\/(\d\.\d)\//)[1] : ''),
    license_url: licenseUrl,
    license_evidence: `${host}/wp-json/pressbooks/v2/books metadata.license: code="${lic.code}", name="${lic.name || ''}", url="${licenseUrl || ''}"`,
    content_type: 'book',
    images_excluded: true,
    publisher: m.publisher?.name || null,
    pressbooks_network: host,
    pressbooks_blog_id: book.id,
    harvest: {
      signals: { inCatalog: m.inCatalog ?? null, bookDirectoryExcluded: m.bookDirectoryExcluded ?? null, wordCount: m.wordCount ?? null },
      scopes: [`pressbooks:${host}:catalog`],
      harvested_at: HARVESTED_AT,
    },
  };
  curation.attribution_text = `"${m.name}" by ${authors || 'unknown'}, ${m.publisher?.name || host}, ${link}, licensed under ${curation.license}${licenseUrl ? ` (${licenseUrl})` : ''}`;
  if (L.sa) curation.share_alike = true;
  if (year) curation.first_published_year = year;
  const country = m.publisher?.address?.addressLocality;
  if (country && /B\.C\.|Canada|Ontario|Alberta/i.test(country)) curation.origin_country = 'CA';
  return {
    source: 'pressbooks', source_id: `${host}/${path}`, title: m.name, author: authors || null,
    author_birth_year: null, author_death_year: null, language: m.inLanguage || null,
    genre: genreOf(m), subjects, popularity_rank: null, cover_url: null, source_url: link,
    published_year: year, word_count: m.wordCount || null, description: desc, est_v_level: null,
    curation_meta: curation,
  };
}

const stats = { fetched: 0, notEnglish: 0, license: {}, offTopic: 0, adult: 0, notCatalog: 0, blocked: [] };
const rows = [];
for (const host of NETWORKS) {
  let page = 1, pages = 1;
  while (page <= pages) {
    const r = await getPage(host, page);
    if (r.status !== 200) { stats.blocked.push(`${host} p${page}: HTTP ${r.status}`); break; }
    pages = r.pages;
    for (const b of r.items) {
      stats.fetched++;
      const m = b.metadata || {};
      const code = m.license?.code || 'none';
      if (!LICENSES[code]) { stats.license[code] = (stats.license[code] || 0) + 1; continue; }
      if (m.inCatalog === false || m.bookDirectoryExcluded === true) { stats.notCatalog++; continue; }
      if (!/^en/i.test(m.inLanguage || '')) { stats.notEnglish++; continue; }
      const hay = [m.name, m.keywords, ...(m.about || []).map((a) => a.name)].join(' ');
      if (ADULT.test(hay)) { stats.adult++; continue; }
      if (EXCLUDE.test(hay) || !genreOf(m)) { stats.offTopic++; continue; }
      rows.push(toRow(host, b));
    }
    page++;
    await sleep(1100);
  }
}
const seen = new Set();
const out = rows.filter((r) => !seen.has(r.source_id) && seen.add(r.source_id))
  .sort((a, b) => (b.word_count || 0) - (a.word_count || 0)).slice(0, LIMIT);
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, out.map((r) => JSON.stringify(r)).join('\n') + '\n');
const dist = {};
for (const r of out) dist[r.curation_meta.license] = (dist[r.curation_meta.license] || 0) + 1;
const genres = {};
for (const r of out) genres[r.genre] = (genres[r.genre] || 0) + 1;
console.log(JSON.stringify({ out: OUT, rows: out.length, eligible: rows.length, licenseDist: dist, genres, excluded: stats }, null, 1));
