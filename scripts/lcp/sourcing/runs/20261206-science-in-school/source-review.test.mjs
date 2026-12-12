// scripts/lcp/sourcing/runs/20261206-science-in-school/source-review.test.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const read = name => JSON.parse(fs.readFileSync(new URL(name, import.meta.url), 'utf8'));
const review = read('./source-review.json');
const robots = read('./robots-evidence.json');
const metadata = read('./metadata-evidence.json');
test('robots proof is complete and the selected metadata path is not disallowed', () => {
  assert.equal(robots.status, 200);
  assert.match(robots.text, /^User-agent: \*/);
  assert.match(robots.text, /Sitemap:\s*\/sitemap.xml/);
  assert.match(robots.text, /Disallow:\s*\/xmlrpc.php/);
  assert.doesNotMatch(robots.text, /^Disallow:\s*\/wp-json/im);
});
test('API probe selected only metadata and 401 produces no item candidates', () => {
  const url = new URL(metadata.url);
  assert.deepEqual(url.searchParams.get('_fields').split(','), ['id', 'date', 'slug', 'link', 'title', 'author', 'categories', 'tags']);
  assert.equal(metadata.status, 401);
  assert.deepEqual(metadata.rows, []);
  assert.equal(review.candidate_count, 0);
  assert.equal(review.eligible_count, 0);
  assert.equal(review.rights.article_license_verified_count, 0);
});
test('unsupported CHECK and receivers remain separate from robots permission', () => {
  for (const k of ['seed_check', 'article_check', 'book_check', 'article_receiver', 'book_receiver']) assert.equal(review.receiving_support[k], false);
  assert.equal(review.receiving_support.eligible_body_path, null);
});
test('body image PDF and database writes remain absent', () => {
  for (const k of ['article_body_requests', 'image_requests', 'pdf_requests', 'whole_article_or_listing_page_requests', 'local_body_files_written']) assert.equal(review.access[k], 0);
  for (const k of ['database_writes', 'source_check_changes', 'publication_writes']) assert.equal(review.validation[k], 0);
});
