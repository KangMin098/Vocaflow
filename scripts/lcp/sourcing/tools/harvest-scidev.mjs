// scripts/lcp/sourcing/tools/harvest-scidev.mjs
// SciDev.Net(scidev.net/global) 카탈로그 수확기 — 글 유형이 WP REST 에 노출되지 않아(posts=0, article 404)
// Yoast 기사 사이트맵(최신 번호부터)에서 URL 을 받고 글 페이지 메타만 판독한다. 본문은 저장하지 않는다.
// 라이선스: 글마다 「Republish … free under our creative commons attribution license」 상자가 있는지 확인하고,
// 버전은 미디어 페이지(/global/media/) 「Creative Commons Attribution 2.0 licence」 문구로 확인한다.
// 「별도 표시」 제외: Republish 상자 없음 · supported-content(제휴·후원 게재) · 다른 매체 최초 게재/전재 문구 · 다른 저작권 표기.
// 사용: node scripts/lcp/sourcing/tools/harvest-scidev.mjs [--limit 500]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'VocaflowCatalog/1.0 (research)';
const BASE = 'https://www.scidev.net/global';
const HARVESTED_AT = '2026-12-05';
const DELAY_MS = 1100;
const argLimit = process.argv.indexOf('--limit');
const LIMIT = argLimit > 0 ? Number(process.argv[argLimit + 1]) : 500;
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../runs/catalog/scidev.jsonl');
const TYPES = new Set(['news', 'features', 'opinions', 'explainer', 'editorials', 'scidev-net-investigates']);
const LIC_URL = 'https://creativecommons.org/licenses/by/2.0/';
const EXCLUDE = /\b(gore|pornograph\w*|sexually explicit)\b/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) =>
  String(s ?? '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const strip = (h) => decode(String(h ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

async function getText(url) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow' });
    if (res.ok) return res.text();
    if (res.status === 404) return null;
    await sleep(3000);
  }
  return null;
}

// 1) 미디어 페이지에서 라이선스 버전 문구
const media = strip(await getText(`${BASE}/media/`));
const verSentence = (media.match(/SciDev\.Net makes the written content of this website available for use by others under a Creative Commons Attribution 2\.0 licence\./) || [])[0] ?? null;
await sleep(DELAY_MS);
if (!verSentence) console.warn('미디어 페이지 2.0 문구 미확인 → 모든 행 hold');

// 2) 사이트맵 URL(최신 번호부터)
const idx = await getText(`${BASE}/sitemap_index.xml`);
await sleep(DELAY_MS);
const maps = [...idx.matchAll(/<loc>([^<]*\/article-sitemap(\d*)\.xml)<\/loc>/g)]
  .map((m) => ({ url: m[1], n: Number(m[2] || 1) })).sort((a, b) => b.n - a.n);

const counts = { fetched: 0, noRepublish: 0, supported: 0, otherOutlet: 0, otherCopyright: 0, adult: 0, typeSkipped: 0, nonEnglish: 0, fetchFail: 0 };
const rows = [];
outer: for (const map of maps) {
  const xml = await getText(map.url);
  await sleep(DELAY_MS);
  if (!xml) continue;
  const urls = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).reverse(); // 새 글 먼저
  for (const url of urls) {
    if (rows.length >= LIMIT) break outer;
    const type = url.replace(`${BASE}/`, '').split('/')[0];
    if (type === 'supported-content') { counts.supported++; continue; }
    if (!TYPES.has(type)) { counts.typeSkipped++; continue; }
    const html = await getText(url);
    await sleep(DELAY_MS);
    counts.fetched++;
    if (!html) { counts.fetchFail++; continue; }
    const lang = (html.match(/<html lang="([^"]+)"/) || [])[1] ?? '';
    if (!lang.startsWith('en')) { counts.nonEnglish++; continue; }
    const hasRepublish = /<h2>Republish<\/h2>[\s\S]{0,200}free under our creative commons attribution license/i.test(html);
    if (!hasRepublish) { counts.noRepublish++; continue; }
    // 재게재 상자 안 textarea = 글 본문 사본(글자수·표기 판독용, 저장 안 함)
    const embed = (html.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/) || [])[1] ?? '';
    const embedText = strip(decode(embed));
    const bodyText = embedText.replace(/This article was originally published on SciDev\.Net[\s\S]*$/, '');
    if (/(originally|first) published (by|in|on) (?!SciDev)/i.test(bodyText) || /\b(republished|reproduced) (from|with permission)/i.test(bodyText)) { counts.otherOutlet++; continue; }
    const copy = [...bodyText.matchAll(/©\s*([^.\n]{0,40})/g)].map((m) => m[1]);
    if (copy.some((c) => !/SciDev/i.test(c))) { counts.otherCopyright++; continue; }
    const title = decode((html.match(/<title>([^<]*)<\/title>/) || [])[1] ?? '').replace(/\s*-\s*SciDev\.Net\s*$/, '').trim();
    const desc = decode((html.match(/<meta name="description" content="([^"]*)"/) || [])[1] ?? '').slice(0, 300) || null;
    if (EXCLUDE.test(`${title} ${desc ?? ''}`)) { counts.adult++; continue; }
    const date = (html.match(/"datePublished":"([^"]+)"/) || [])[1] ?? null;
    const author = strip((html.match(/<h4>By:\s*([\s\S]*?)<\/h4>/) || [])[1] ?? '').replace(/\s+and\s+/g, ', ') || null;
    const wc = bodyText ? bodyText.split(' ').length : null;
    const year = date ? Number(date.slice(0, 4)) : null;
    const meta = {
      content_type: 'article', images_excluded: true, first_published_year: year,
      harvest: { signals: { date_published: date, article_type: type }, scopes: ['scidev:sitemap-latest'], harvested_at: HARVESTED_AT },
    };
    if (verSentence) {
      meta.license = 'CC BY 2.0';
      meta.license_url = LIC_URL;
      meta.license_evidence = `글 페이지 Republish 상자 「free under our creative commons attribution license」 + ${BASE}/media/ 「${verSentence}」`;
      meta.attribution_text = `"${title}" by ${author ?? 'SciDev.Net'}, SciDev.Net, ${url}, licensed under CC BY 2.0 (${LIC_URL})`;
    } else meta.rights_hold_reason = 'CC 버전 문구 미확인';
    rows.push({
      source: 'scidev', source_id: url.replace(`${BASE}/`, '').replace(/\/$/, ''), title, author,
      author_birth_year: null, author_death_year: null, language: 'en', genre: 'article', subjects: [type],
      popularity_rank: null, cover_url: null, source_url: url, published_year: year, word_count: wc,
      description: desc, est_v_level: null, curation_meta: meta,
    });
    if (rows.length % 50 === 0) console.log(`rows ${rows.length} (fetched ${counts.fetched})`);
  }
}
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
const types = {}; for (const r of rows) types[r.subjects[0]] = (types[r.subjects[0]] ?? 0) + 1;
console.log(JSON.stringify({ rows: rows.length, types, counts, out: OUT }));
