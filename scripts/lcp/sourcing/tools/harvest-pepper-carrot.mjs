// scripts/lcp/sourcing/tools/harvest-pepper-carrot.mjs
// Pepper&Carrot (David Revoy, CC BY 4.0) 에피소드 목록 수확기 — 목록·메타데이터만, 본문/이미지 다운로드 없음.
// 근거: framagit.org/peppercarrot/webcomics README 「Content in this repository is licensed under CC BY 4.0」.
// 실행: node scripts/lcp/sourcing/tools/harvest-pepper-carrot.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = 'VocaflowCatalog/1.0 (research)';
const DELAY_MS = 1100;
const API = 'https://framagit.org/api/v4/projects/peppercarrot%2Fwebcomics/repository/tree';
const RAW = 'https://framagit.org/peppercarrot/webcomics/-/raw/master';
const BLOB = 'https://framagit.org/peppercarrot/webcomics/-/tree/master';
const HARVESTED_AT = '2026-12-05';
const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, '../runs/catalog/pepper_carrot.jsonl');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
async function get(url) {
  const wait = last + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  last = Date.now();
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

async function listTree(path) {
  const out = [];
  for (let page = 1; ; page++) {
    const q = `${API}?per_page=100&page=${page}${path ? `&path=${encodeURIComponent(path)}` : ''}`;
    const items = await (await get(q)).json();
    out.push(...items);
    if (items.length < 100) return out;
  }
}

const root = await listTree('');
const eps = root
  .filter((n) => n.type === 'tree' && /^ep\d+_/.test(n.name))
  .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

const rows = [];
for (const ep of eps) {
  const dir = ep.name;
  const num = Number(dir.match(/^ep(\d+)/)[1]);
  const info = await (await get(`${RAW}/${dir}/info.json`)).json().catch(() => ({}));
  if (info.public === 0) continue;
  let title = dir.replace(/^ep\d+_/, '').replace(/-/g, ' ');
  try {
    const readme = await (await get(`${RAW}/${dir}/README.md`)).text();
    const m = readme.replace(/^﻿/, '').match(/^#\s*(.+)$/m);
    if (m && /[A-Za-z]{3}/.test(m[1].replace(/^Episode \d+:?/, ''))) title = m[1].trim();
    else title = `Episode ${num}: ${title}`;
  } catch { /* README 없음 → 폴더명 */ }
  const enFiles = await listTree(`${dir}/lang/en`).catch(() => []);
  const svgs = enFiles.filter((f) => f.name.endsWith('.svg')).map((f) => f.name);
  const year = info.published ? Number(info.published.slice(0, 4)) : null;
  const authors = [...new Set([...(info.credits?.art ?? []), ...(info.credits?.scenario ?? [])]
    .map((s) => s.replace(/\s*<.*>$/, '').trim()))];
  const author = authors.length ? authors.join(', ') : 'David Revoy';
  const sourceUrl = `https://www.peppercarrot.com/en/webcomic/${dir}.html`;
  rows.push({
    source: 'pepper_carrot', source_id: dir, title, author,
    author_birth_year: null, author_death_year: null,
    language: svgs.length ? 'en' : (info['original-language'] ?? null),
    genre: 'fantasy comic', subjects: ['webcomic', 'fantasy', 'witchcraft'],
    popularity_rank: null, cover_url: null, source_url: sourceUrl,
    published_year: year, word_count: null, description: null, est_v_level: null,
    curation_meta: {
      license: 'CC BY 4.0',
      license_url: 'https://creativecommons.org/licenses/by/4.0/',
      license_evidence: 'framagit.org/peppercarrot/webcomics README.md §License: "Content in this repository is licensed under the Creative Commons Attribution 4.0 International License" (episode folder in that repo)',
      attribution_text: `"${title}" by ${author}, Pepper&Carrot, www.peppercarrot.com, ${sourceUrl}, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)`,
      content_type: 'comic',
      origin_country: 'FR',
      first_published_year: year,
      images_excluded: true,
      rights_hold_reason: '표시 형식 미지원(만화 리더 없음)',
      episode_number: num,
      original_language: info['original-language'] ?? null,
      dialogue_source: svgs.length ? {
        repo: 'https://framagit.org/peppercarrot/webcomics',
        dir_url: `${BLOB}/${dir}/lang/en`,
        raw_base: `${RAW}/${dir}/lang/en/`,
        files: svgs,
      } : null,
      harvest: {
        signals: { supporters: info.supporters ?? null, published: info.published ?? null, en_pages: svgs.length },
        scopes: ['pepper_carrot:all_episodes'],
        harvested_at: HARVESTED_AT,
      },
    },
  });
  console.log(`${dir} · ${title} · en svg ${svgs.length}`);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.log(`wrote ${rows.length} rows → ${OUT}`);
