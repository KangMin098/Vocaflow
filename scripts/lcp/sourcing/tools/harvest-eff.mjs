// scripts/lcp/sourcing/tools/harvest-eff.mjs
// EFF Deeplinks 블로그 카탈로그 수확 — 목록·메타데이터만(본문은 단어 수·별도 라이선스 표기 확인에만 쓰고 저장하지 않는다).
// 라이선스 근거: https://www.eff.org/copyright — "Any and all original material on the EFF website may be freely
// distributed at will under the Creative Commons Attribution 4.0 International License (CC-BY), unless otherwise noted."
// 항목마다 본문에 다른 라이선스·타 매체 원출처 표기가 있으면 license 키를 빼고 보류한다.
// robots.txt: User-agent * Crawl-delay: 30 → 요청 간 30초.
// 실행: node scripts/lcp/sourcing/tools/harvest-eff.mjs [--limit 200] [--max-words 1500]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'VocaflowCatalog/1.0 (research)';
const DELAY_MS = 30_000;
const BASE = 'https://www.eff.org';
const LIC = 'CC BY 4.0';
const LIC_URL = 'https://creativecommons.org/licenses/by/4.0/';
const HARVESTED_AT = '2026-12-05';
const argv = process.argv.slice(2);
const opt = (k, d) => (argv.includes(k) ? Number(argv[argv.indexOf(k) + 1]) : d);
const LIMIT = opt('--limit', 200);
const MAX_WORDS = opt('--max-words', 1500);
const MAX_LIST_PAGES = opt('--max-pages', 40);
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../runs/catalog/eff.jsonl');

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
const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
  .replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
const strip = (s) => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const clip = (s) => (s && s.length > 300 ? s.slice(0, 297) + '…' : s || null);
const EXCLUDE_TITLE = /^(podcast episode|effector|eff('s)? (is )?hiring|job opening)/i;

// 본문 검사: 단어 수 · 다른 라이선스/원출처 표기
function inspectBody(html) {
  const text = strip(html);
  const words = text ? text.split(/\s+/).length : 0;
  const ccOther = [...html.matchAll(/creativecommons\.org\/licenses\/([a-z-]+)\/([\d.]+)/gi)]
    .map((m) => `${m[1]}/${m[2]}`).filter((x) => x.toLowerCase() !== 'by/4.0');
  const originNote = /(originally (published|appeared)|first (published|appeared)|this (article|post|piece) (was )?(re)?published|cross-?posted|republished (with permission|from))/i.exec(text);
  return { words, ccOther, originNote: originNote ? text.slice(Math.max(0, originNote.index - 60), originNote.index + 120) : null, text };
}

// 1) 사이트 선언 확인
const cp = strip(await get(`${BASE}/copyright`));
if (!/freely distributed at will under the Creative Commons Attribution 4\.0 International License/i.test(cp)) throw new Error('EFF /copyright CC BY 4.0 선언을 찾지 못함 — 중단');

// 2) RSS(최근 50편, 본문 포함)
const cands = new Map(); // url → {title, authors, date, teaser, bodyHtml?}
const feed = await get(`${BASE}/rss/updates.xml`);
for (const it of feed.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
  const x = it[1];
  const link = (x.match(/<link>([^<]+)<\/link>/) || [])[1];
  if (!link || !link.includes('/deeplinks/')) continue;
  cands.set(link.trim(), {
    title: decode((x.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '').trim(),
    authors: [...x.matchAll(/<dc:creator>([^<]+)<\/dc:creator>/g)].map((m) => decode(m[1]).trim()),
    date: new Date((x.match(/<pubDate>([^<]+)<\/pubDate>/) || [])[1]),
    bodyHtml: decode((x.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || ''),
    via: 'rss',
  });
}

const rows = [];
const stat = { long: 0, other_license_hold: 0, excluded_title: 0, fetch_failed: 0 };
function addRow(url, c, insp, rank) {
  const year = c.date && !isNaN(c.date) ? c.date.getUTCFullYear() : null;
  const author = c.authors.join(', ') || 'Electronic Frontier Foundation';
  const hold = insp.ccOther.length || insp.originNote;
  const id = url.replace(`${BASE}/deeplinks/`, '');
  if (hold) stat.other_license_hold++;
  rows.push({
    source: 'eff', source_id: id, title: c.title, author, author_birth_year: null, author_death_year: null,
    language: 'en', genre: 'digital rights blog post', subjects: ['digital rights', 'technology'], popularity_rank: null,
    cover_url: null, source_url: url, published_year: year, word_count: insp.words || null,
    description: clip(c.teaser || insp.text), est_v_level: null,
    curation_meta: {
      ...(hold ? { rights_hold_reason: `본문에 별도 표기: ${insp.ccOther.length ? 'CC ' + insp.ccOther.join(',') : ''} ${insp.originNote || ''}`.trim() } : {
        license: LIC, license_url: LIC_URL,
        license_evidence: `https://www.eff.org/copyright: "Any and all original material on the EFF website may be freely distributed at will under the Creative Commons Attribution 4.0 International License (CC-BY), unless otherwise noted." — 항목 본문(${c.via === 'rss' ? 'RSS description' : '기사 페이지'})에 다른 라이선스·원출처 표기 없음 확인`,
      }),
      attribution_text: `"${c.title}" by ${author}, Electronic Frontier Foundation, ${url}, licensed under ${LIC} (${LIC_URL})`,
      content_type: 'article', origin_country: 'US', first_published_year: year, images_excluded: true,
      harvest: { signals: { recency_rank: rank, via: c.via, published: c.date && !isNaN(c.date) ? c.date.toISOString().slice(0, 10) : null }, scopes: ['eff:deeplinks-recent-short'], harvested_at: HARVESTED_AT },
    },
  });
}

let rank = 0;
const done = new Set();
async function consider(url, c) {
  if (done.has(url) || rows.length >= LIMIT) return;
  done.add(url); rank++;
  if (EXCLUDE_TITLE.test(c.title)) { stat.excluded_title++; return; }
  let bodyHtml = c.bodyHtml;
  if (!bodyHtml) {
    try {
      const page = await get(url);
      bodyHtml = (page.match(/field--name-body[^>]*>([\s\S]*?)<\/article>/) || [])[1] || '';
    } catch (e) { stat.fetch_failed++; console.warn(String(e)); return; }
  }
  const insp = inspectBody(bodyHtml);
  if (insp.words > MAX_WORDS) { stat.long++; return; }
  addRow(url, c, insp, rank);
  if (rows.length % 10 === 0) console.log(`rows ${rows.length} (checked ${rank})`);
}
for (const [url, c] of cands) await consider(url, c);

// 3) 목록 페이지(/deeplinks?page=N) → 기사 페이지 개별 확인
for (let p = 0; p < MAX_LIST_PAGES && rows.length < LIMIT; p++) {
  let html;
  try { html = await get(`${BASE}/deeplinks${p ? `?page=${p}` : ''}`); } catch (e) { stat.fetch_failed++; console.warn(String(e)); continue; }
  for (const art of html.matchAll(/<article[^>]*node--blog--teaser[^>]*>([\s\S]*?)<\/article>/g)) {
    const a = art[1];
    const href = (a.match(/<h3 class="node__title"><a href="([^"]+)"/) || [])[1];
    if (!href) continue;
    const url = BASE + href;
    if (done.has(url)) continue;
    const authors = [...((a.match(/<span class="node-author">([\s\S]*?)<\/span>/) || [])[1] || '').matchAll(/<a [^>]*>([^<]+)<\/a>/g)].map((m) => decode(m[1]).trim());
    const dateStr = strip((a.match(/<span class="node-date">([\s\S]*?)<\/span>/) || [])[1] || '').replace(/^\|\s*/, '');
    await consider(url, {
      title: strip((a.match(/<h3 class="node__title">([\s\S]*?)<\/h3>/) || [])[1] || ''),
      authors, date: new Date(`${dateStr} UTC`),
      teaser: strip((a.match(/field--name-body[\s\S]*?field__item[^>]*>([\s\S]*?)<\/div>/) || [])[1] || ''),
      via: 'listing+page',
    });
    if (rows.length >= LIMIT) break;
  }
}
fs.writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.log(JSON.stringify({ out: OUT, rows: rows.length, ...stat }));
