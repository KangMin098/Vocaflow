// scripts/lcp/sourcing/tools/harvest-360info.mjs
// 360info.org 카탈로그 수확기 — WordPress REST(wp-json/wp/v2/posts) 목록만 읽는다.
// 본문은 저장하지 않는다(글자수·저자·라이선스 표기 판독에만 쓰고 버린다).
// 라이선스는 글마다 본문 끝 「Originally published under Creative Commons by 360info」 링크의 href 로 확인한다.
// 사용: node scripts/lcp/sourcing/tools/harvest-360info.mjs [--limit 400]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'VocaflowCatalog/1.0 (research)';
const API = 'https://360info.org/wp-json/wp/v2/posts';
const HARVESTED_AT = '2026-12-05';
const DELAY_MS = 1100;
const argLimit = process.argv.indexOf('--limit');
const LIMIT = argLimit > 0 ? Number(process.argv[argLimit + 1]) : 400;
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../runs/catalog/info360.jsonl');
const EXCLUDE_TAG = /(^|-)(gore|sexual|adult|porn)(-|$)/;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) =>
  String(s ?? '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const strip = (h) => decode(String(h ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const titleCase = (slug) => slug.split('-').map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');

async function getJson(url) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (res.ok) return res.json();
    if (res.status >= 500) { await sleep(3000); continue; }
    throw new Error(`HTTP ${res.status} ${url}`);
  }
  throw new Error(`retries exhausted ${url}`);
}

function authorsFrom(html, licIdx) {
  // 본문 끝 저자 소개 문단: <strong>이름</strong> is ...
  const tail = html.slice(Math.max(0, licIdx - 2500), licIdx);
  const names = [...tail.matchAll(/<strong>([\s\S]*?)<\/strong>/g)]
    .map((m) => strip(m[1]).replace(/[,:]$/, '').trim())
    .filter((n) => n && n.length <= 60 && /^[\p{L}.'’\- ]+$/u.test(n) && n.split(' ').length <= 6);
  return [...new Set(names)];
}

const rows = [];
let excludedNoLicense = 0, excludedAdult = 0, excludedNonPost = 0;
for (let page = 1; rows.length < LIMIT; page++) {
  const url = `${API}?per_page=100&page=${page}&orderby=date&order=desc&_fields=id,link,date,title,excerpt,content,class_list,type`;
  let list;
  try { list = await getJson(url); } catch (e) { console.error(String(e)); break; }
  if (!Array.isArray(list) || list.length === 0) break;
  for (const p of list) {
    if (rows.length >= LIMIT) break;
    if (p.type !== 'post') { excludedNonPost++; continue; }
    const html = p.content?.rendered ?? '';
    const cls = p.class_list ?? [];
    const tags = cls.filter((c) => c.startsWith('tag-')).map((c) => c.slice(4));
    if (tags.some((t) => EXCLUDE_TAG.test(t))) { excludedAdult++; continue; }
    const licIdx = html.lastIndexOf('Originally published under');
    const licHref = licIdx >= 0 ? (html.slice(licIdx, licIdx + 400).match(/href="(https?:\/\/creativecommons\.org\/licenses\/[^"]+)"/) || [])[1] : null;
    const cats = cls.filter((c) => c.startsWith('category-')).map((c) => titleCase(c.slice(9)));
    const title = strip(p.title?.rendered);
    const authors = licIdx >= 0 ? authorsFrom(html, licIdx) : [];
    const text = strip(html);
    const wc = text ? text.split(' ').length : null;
    const year = Number(String(p.date).slice(0, 4)) || null;
    const desc = strip(p.excerpt?.rendered).slice(0, 300) || null;
    const meta = {
      content_type: 'article',
      images_excluded: true,
      first_published_year: year,
      harvest: { signals: { wp_id: p.id, date: p.date }, scopes: ['info360:wp-rest-latest'], harvested_at: HARVESTED_AT },
    };
    if (licHref) {
      const m = licHref.match(/licenses\/([a-z-]+)\/(\d\.\d)/);
      const lic = m ? `CC ${m[1].toUpperCase()} ${m[2]}` : null;
      if (lic) {
        meta.license = lic;
        meta.license_url = licHref;
        meta.license_evidence = `wp-json content.rendered 끝 「Originally published under Creative Commons by 360info」 링크 href=${licHref}`;
        meta.attribution_text = `"${title}" by ${authors.join(', ') || '360info'}, 360info, ${p.link}, licensed under ${lic} (${licHref})`;
        if (m[1].includes('sa')) meta.share_alike = true;
      }
    }
    if (!meta.license) { excludedNoLicense++; meta.rights_hold_reason = '글별 CC 표기 미확인'; }
    rows.push({
      source: 'info360', source_id: String(p.id), title, author: authors.join(', ') || null,
      author_birth_year: null, author_death_year: null, language: 'en', genre: 'article', subjects: cats,
      popularity_rank: null, cover_url: null, source_url: p.link, published_year: year, word_count: wc,
      description: desc, est_v_level: null, curation_meta: meta,
    });
  }
  console.log(`page ${page}: rows ${rows.length}`);
  await sleep(DELAY_MS);
}
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
const dist = {};
for (const r of rows) { const k = r.curation_meta.license ?? '(none→hold)'; dist[k] = (dist[k] ?? 0) + 1; }
console.log(JSON.stringify({ rows: rows.length, license: dist, excludedAdult, excludedNonPost, noLicenseHeld: excludedNoLicense, out: OUT }));
