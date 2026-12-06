// scripts/lcp/sourcing/runs/20261206-wikiversity/source-review.test.mjs
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const r = JSON.parse(fs.readFileSync(new URL('./source-review.json', import.meta.url), 'utf8'));
test('site licence evidence does not promote unverified items', () => {
  assert.equal(r.rights.current_footer_license_link_verified, 'https://creativecommons.org/licenses/by-sa/4.0/');
  assert.equal(r.rights.individual_rights_verified, 0);
  assert.equal(r.candidate_count, 0);
  assert.equal(r.eligible_count, 0);
});
test('API robots block and body boundaries remain effective', () => {
  assert.ok(r.access.relevant_rules.includes('Wildcard Disallow /w/'));
  assert.ok(r.access.relevant_rules.includes('Wildcard Disallow /api/'));
  for (const k of ['api_requests', 'learning_resource_body_requests', 'image_or_pdf_requests', 'body_files_written']) assert.equal(r.access[k], 0);
});
test('unsupported receiver and checks cannot be silently added by discovery', () => {
  for (const k of ['seed_check', 'article_check', 'book_check', 'text_receiver', 'source_id_created']) assert.equal(r.receiving_support[k], false);
  assert.equal(r.receiving_support.eligible_body_path, null);
  for (const k of ['database_writes', 'check_changes', 'publication_writes']) assert.equal(r.validation[k], 0);
});
