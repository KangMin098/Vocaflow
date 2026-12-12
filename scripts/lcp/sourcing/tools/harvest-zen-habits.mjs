// scripts/lcp/sourcing/tools/harvest-zen-habits.mjs
// Zen Habits (zenhabits.net) 카탈로그 수확 — 목록·메타데이터만(본문 저장 없음).
// 근거: 저자 Leo Babauta 의 저작권 포기 선언 https://zenhabits.net/uncopyright/
// ("This entire blog ... are uncopyrighted (since January 2008)") — 수확 때 선언 문구를 다시 확인한다.
// 2008-01 이전 글은 선언 이전이라 license 키를 빼고 보류 사유를 남긴다.
// 실행: node scripts/lcp/sourcing/tools/harvest-zen-habits.mjs [--limit 300]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'VocaflowCatalog/1.0 (research)';
const DELAY_MS = 1100; // robots.txt 에 Crawl-delay 없음 → 1.1초
const BASE = 'https://zenhabits.net';
const DEDICATION_URL = `${BASE}/uncopyright/`;
const HARVESTED_AT = '2026-12-05';
const args = process.argv.slice(2);
const LIMIT = Number(args[args.indexOf('--limit') + 1]) || 300;
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../runs/catalog/zen_habits.jsonl');
const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function get(url) {
  const wait = last + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}
const decode = (s) => s.replace(/&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&mdash;/g, '—')
  .replace(/&ndash;/g, '–').replace(/&hellip;/g, '…').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  .replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
const strip = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// 1) 선언 페이지 확인
const ded = strip(await get(DEDICATION_URL));
const dedOk = /uncopyrighted \(since January 2008\s*\)/i.test(ded) && /public domain/i.test(ded);
if (!dedOk) throw new Error('uncopyright 선언 문구를 찾지 못함 — 중단');

// 2) 아카이브 파싱(연·월·일·제목·경로, 최신순)
const arch = await get(`${BASE}/archives/`);
const tokenRe = /<div class="year">\s*<h\d>(\d{4})<\/h\d>|<h4>([A-Za-z]+)<\/h4>|<div class="day">\s*<p>(\d{1,2})<\/p>|<a href="(\/[a-z0-9-]+\/)">([^<]+)<\/a>/g;
let y = null, m = null, d = null;
const posts = [];
const seen = new Set();
for (const t of arch.matchAll(tokenRe)) {
  if (t[1]) y = +t[1];
  else if (t[2] && MONTHS.includes(t[2].toLowerCase())) m = MONTHS.indexOf(t[2].toLowerCase()) + 1;
  else if (t[3]) d = +t[3];
  else if (t[4] && y && m && !seen.has(t[4])) {
    seen.add(t[4]);
    posts.push({ slug: t[4], title: decode(t[5]).trim(), year: y, month: m, day: d });
  }
}
console.log(`archive posts: ${posts.length}`);

// 3) 글마다 저자·단어 수·소개 확인
const rows = [];
let guest = 0, failed = 0;
for (const p of posts) {
  if (rows.length >= LIMIT) break;
  const url = BASE + p.slug;
  let html;
  try { html = await get(url); } catch (e) { failed++; console.warn(String(e)); continue; }
  const body = (html.match(/<div class="post-content">([\s\S]*?)<\/article>/) || [])[1] || '';
  const byline = strip((body.match(/<h4[^>]*>\s*By([\s\S]*?)<\/h4>/i) || [])[1] || '');
  if (byline && !/leo babauta/i.test(byline)) { guest++; continue; } // 객원 글은 선언 대상 아님
  const paras = [...body.matchAll(/<p>([\s\S]*?)<\/p>/g)].map((x) => strip(x[1])).filter(Boolean);
  const text = paras.join(' ');
  const wc = text ? text.split(/\s+/).length : null;
  const desc = paras[0] ? (paras[0].length > 300 ? paras[0].slice(0, 297) + '…' : paras[0]) : null;
  const preDedication = p.year < 2008;
  const meta = {
    ...(preDedication ? {} : {
      license: 'Uncopyrighted (author dedication)',
      license_url: DEDICATION_URL,
      license_evidence: `${DEDICATION_URL} 저자 선언: "This entire blog, and all my ebooks, are uncopyrighted (since January 2008). That means I've put them in the public domain" — 글 byline 이 Leo Babauta(객원 아님) 확인`,
    }),
    ...(preDedication ? { rights_hold_reason: '2008-01 선언 이전 게시 — 소급 여부 개별 확인 필요' } : {}),
    author_pd_dedication: DEDICATION_URL,
    attribution_text: `"${p.title}" by Leo Babauta, Zen Habits, ${url}, uncopyrighted by the author (${DEDICATION_URL})`,
    content_type: 'article',
    origin_country: null,
    first_published_year: p.year,
    images_excluded: true,
    harvest: { signals: { archive_order: posts.indexOf(p) + 1, published: `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day ?? 1).padStart(2, '0')}` }, scopes: ['zen_habits:archives-recent'], harvested_at: HARVESTED_AT },
  };
  rows.push({
    source: 'zen_habits', source_id: p.slug.replace(/\//g, ''), title: p.title, author: 'Leo Babauta',
    author_birth_year: null, author_death_year: null, language: 'en', genre: 'self-improvement essay', subjects: ['habits', 'mindfulness'],
    popularity_rank: null, cover_url: null, source_url: url, published_year: p.year, word_count: wc, description: desc, est_v_level: null,
    curation_meta: meta,
  });
  if (rows.length % 25 === 0) console.log(`rows ${rows.length}`);
}
fs.writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.log(JSON.stringify({ out: OUT, rows: rows.length, guest_excluded: guest, fetch_failed: failed }));
