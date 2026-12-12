// scripts/lcp/sourcing/runs/20261206-science-in-school/metadata-probe.mjs
// Robots-checked metadata-only API probe. No content, excerpt, embeds, media or article requests.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const robots = JSON.parse(fs.readFileSync(new URL('./robots-evidence.json', import.meta.url), 'utf8'));
assert.equal(robots.status, 200);
assert.match(robots.text, /^User-agent: \*/);
assert.doesNotMatch(robots.text, /^Disallow:\s*\/(?:\s|$)|^Disallow:\s*\/wp-json/im);
const url = new URL('https://scienceinschool.org/wp-json/wp/v2/posts');
url.search = new URLSearchParams({ per_page: '5', _fields: 'id,date,slug,link,title,author,categories,tags' }).toString();
const response = await fetch(url, { redirect: 'manual', headers: { Accept: 'application/json', 'User-Agent': 'VocaflowSourceReview/1.0 (metadata only)' }, signal: AbortSignal.timeout(20000) });
const type = response.headers.get('content-type');
const result = { url: url.href, status: response.status, content_type: type, location: response.headers.get('location'), rows: [], note: null };
if (response.ok && /application\/json/i.test(type ?? '')) {
  const json = await response.json();
  if (Array.isArray(json)) {
    const allowed = ['id', 'date', 'slug', 'link', 'title', 'author', 'categories', 'tags'];
    for (const row of json) {
      assert.ok(Object.keys(row).every(k => allowed.includes(k)), 'API returned an unrequested field');
      result.rows.push(row);
    }
  } else result.note = 'JSON was not an article metadata array.';
} else {
  result.note = 'Non-success or non-JSON response: did not read or store body; no retry or alternative route.';
  await response.body?.cancel();
}
fs.writeFileSync(new URL('./metadata-evidence.json', import.meta.url), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
