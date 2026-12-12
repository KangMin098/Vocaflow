// scripts/lcp/sourcing/tools/harvest-open-newswire.mjs
// Open Newswire(발견용 목록) 카탈로그 수확 — 목록·메타데이터만(본문 저장 없음).
// feed.opennewswire.org 는 Cloudflare 챌린지로 막혀 있어(우회 금지) 공개 저장소의 매체 목록
// https://github.com/Open-Newswire/opennewswire/blob/main/scripts/data/feeds.csv 를 발견 목록으로 쓴다.
// 그 목록에서 영어 · active · license_name 이 CC BY / CC BY-SA 인 매체만 고르고(NC·ND·Attribution+·PD 제외),
// 각 매체의 RSS 를 직접 읽어 최신 글을 매체별로 고르게 뽑는다. 라이선스는 매체 단위 선언(Open Newswire 분류 +
// 매체 license_link)이며 항목 단위 확인이 아님을 license_evidence 에 적는다.
// 360info 는 전용 수확기(harvest-360info.mjs)가 있어 제외한다.
// 실행: node scripts/lcp/sourcing/tools/harvest-open-newswire.mjs [--limit 300]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'VocaflowCatalog/1.0 (research)';
const DELAY_MS = 1100;
const FEEDS_CSV = 'https://raw.githubusercontent.com/Open-Newswire/opennewswire/main/scripts/data/feeds.csv';
const HARVESTED_AT = '2026-12-05';
const argv = process.argv.slice(2);
const LIMIT = argv.includes('--limit') ? Number(argv[argv.indexOf('--limit') + 1]) : 300;
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../runs/catalog/open_newswire.jsonl');
const LICENSES = {
  'CC BY': { url: 'https://creativecommons.org/licenses/by/4.0/', sa: false },
  'CC BY-SA': { url: 'https://creativecommons.org/licenses/by-sa/4.0/', sa: true },
};
const SKIP_OUTLETS = new Set(['360info']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function get(url) {
  const wait = last + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}
function parseCsv(s) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift();
  return rows.map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}
const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#0?39;|&#8217;|&rsquo;/g, "'").replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
const strip = (s) => decode(decode(s || '')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`)); return m ? m[1] : ''; };
const clip = (s) => (s && s.length > 300 ? s.slice(0, 297) + '…' : s || null);
const ADULT = /\b(sex(ual)?|rape|porn|gore|beheading|torture)\b/i;

function parseFeed(xml) {
  const items = [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/g), ...xml.matchAll(/<entry[\s>]([\s\S]*?)<\/entry>/g)];
  return items.map(([, x]) => {
    const link = strip(tag(x, 'link')) || (x.match(/<link[^>]*href="([^"]+)"/) || [])[1] || '';
    const full = tag(x, 'content:encoded') || tag(x, 'content');
    const text = strip(full);
    return {
      title: strip(tag(x, 'title')), link: link.trim(), guid: strip(tag(x, 'guid')) || strip(tag(x, 'id')),
      authors: [...x.matchAll(/<dc:creator>([\s\S]*?)<\/dc:creator>/g)].map((m) => strip(m[1])).concat(strip(tag(tag(x, 'author'), 'name')) ? [strip(tag(tag(x, 'author'), 'name'))] : []),
      date: new Date(strip(tag(x, 'pubDate')) || strip(tag(x, 'published')) || strip(tag(x, 'updated')) || strip(tag(x, 'dc:date'))),
      desc: strip(tag(x, 'description')) || strip(tag(x, 'summary')) || text,
      words: text ? text.split(/\s+/).length : null,
      cats: [...x.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map((m) => strip(m[1])).filter(Boolean).slice(0, 6),
    };
  }).filter((i) => i.title && /^https?:\/\//.test(i.link));
}

const outlets = parseCsv(await get(FEEDS_CSV))
  .filter((o) => o.language_name === 'English' && o.active === '1' && LICENSES[o.license_name] && !SKIP_OUTLETS.has(o.name));
console.log(`outlets: ${outlets.length}`);

const stat = { outlets_ok: 0, outlets_failed: [], adult_excluded: 0, non_latin_excluded: 0 };
const perOutlet = [];
for (const o of outlets) {
  try {
    const items = parseFeed(await get(o.url));
    if (!items.length) throw new Error('no items');
    perOutlet.push({ o, items });
    stat.outlets_ok++;
  } catch (e) { stat.outlets_failed.push(`${o.name}: ${String(e.message || e)}`); }
}

// 매체별 라운드로빈
const rows = []; const seen = new Set();
for (let k = 0; rows.length < LIMIT; k++) {
  let any = false;
  for (const { o, items } of perOutlet) {
    if (rows.length >= LIMIT) break;
    const it = items[k]; if (!it) continue; any = true;
    if (seen.has(it.link)) continue; seen.add(it.link);
    const letters = it.title.match(/\p{L}/gu) || [];
    const latin = it.title.match(/[A-Za-z]/g) || [];
    if (letters.length >= 8 && latin.length < letters.length * 0.6) { stat.non_latin_excluded++; continue; }
    if (ADULT.test(`${it.title} ${it.cats.join(' ')}`)) { stat.adult_excluded++; continue; }
    const lic = LICENSES[o.license_name];
    const licName = o.license_name; // 버전은 매체 선언에 따라 다를 수 있어 붙이지 않는다
    const author = [...new Set(it.authors.filter(Boolean))].join(', ') || o.name;
    const year = isNaN(it.date) ? null : it.date.getUTCFullYear();
    rows.push({
      source: 'open_newswire', source_id: it.guid || it.link, title: it.title, author,
      author_birth_year: null, author_death_year: null, language: 'en', genre: 'news article', subjects: it.cats,
      popularity_rank: null, cover_url: null, source_url: it.link, published_year: year, word_count: it.words,
      description: clip(it.desc), est_v_level: null,
      curation_meta: {
        license: licName, license_url: o.license_link || lic.url,
        license_evidence: `매체 단위 선언: Open Newswire feeds.csv(${FEEDS_CSV}) 의 "${o.name}" license_name="${o.license_name}", 매체 라이선스 페이지 ${o.license_link || '(없음)'} — 항목 페이지에서 직접 확인하지 않음(버전 미확정)`,
        attribution_text: `"${it.title}" by ${author}, ${o.name}, ${it.link}, licensed under ${licName} (${o.license_link || lic.url})`,
        content_type: 'article', ...(lic.sa ? { share_alike: true } : {}),
        rights_hold_reason: '발견용 색인 — 원 매체의 항목별 라이선스 확인 전 보류',
        outlet: o.name, outlet_feed: o.url, outlet_license_link: o.license_link || null,
        first_published_year: year, images_excluded: true,
        harvest: { signals: { feed_position: k + 1, published: isNaN(it.date) ? null : it.date.toISOString().slice(0, 10) }, scopes: ['open_newswire:outlet-rss-recent'], harvested_at: HARVESTED_AT },
      },
    });
  }
  if (!any) break;
}
fs.writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.log(JSON.stringify({ out: OUT, rows: rows.length, ...stat }, null, 1));
