// art-src/game/phonics-finish-r36/finalize-unit-r38.cjs
// Mark delivery only after both exact independent app acceptances exist.
const fs = require('node:fs'), path = require('node:path');
const { sha } = require('./deliver-scenes.cjs');
const root = path.resolve(__dirname, '../../..'), prefix = 'art-src/game/phonics-finish-r36/';
const read = file => fs.readFileSync(path.join(root, file));
const json = file => JSON.parse(read(file));
const save = (file, value) => fs.writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
const inputPath = prefix + 'unit-app-r38-r2.input.json', input = json(inputPath), inputSha = sha(read(inputPath));
const app_reviews = ['sol', 'terra'].map(name => {
  const file = prefix + `judge/${name}-unit-app-r38-r2.json`, bytes = read(file), review = JSON.parse(bytes);
  if (review.input_sha256 !== inputSha || review.verdict !== 'PASS') throw Error('Independent app acceptance missing');
  if (review.items.length !== 15 || new Set(review.items.map(item => item.word)).size !== 15 || input.accepted_words.some(word => !review.items.some(item => item.word === word && item.verdict === 'PASS'))) throw Error('Exact app coverage missing');
  return { path: file, sha256: sha(bytes), git_sha256: sha(Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n'))), configured_model: review.configured_model, response_model: review.response_model ?? null };
});
if (!['gpt-6.2-sol', 'gpt-6.1-terra'].every(model => app_reviews.some(review => review.configured_model === model))) throw Error('Independent selected model pair missing');
const productionPath = prefix + 'production.json', production = json(productionPath);
if (production.items.some(item => item.status === 'GENERATION_STARTED')) throw Error('Preserve active production');
const sceneWords = json(prefix + 'scenes-delivery-r38.json').accepted.map(row => row.word);
for (const word of sceneWords) production.items.find(item => item.word === word).status = 'DELIVERED';
save(productionPath, production);
save(prefix + 'unit-status-r38.json', {
  round: 38,
  scope: 'Thirteen scene bindings and two exact existing-picture replacements; no complete-book or live-learning acceptance',
  accepted_words: input.accepted_words,
  counts_this_delivery: { exact_reuse_completed: 2, existing_art_correction_completed: 1, new_original_completed: 12, independently_accepted: 15, app_connected: 15, delivered: 15 },
  cumulative_display_overrides: 131,
  physical_original_empty_bindings: 195,
  cumulative_original_empty_bindings_resolved: 129,
  remaining_original_empty_bindings: 66,
  remaining_legacy_human_face_bindings: 21,
  app_input: { path: inputPath, sha256: inputSha },
  app_reviews,
  actual_activity_words: input.actual_activity_words,
  other_ten_gallery_only: true,
  prior_hold_review: input.prior_review,
  book_scope: 'Five authored word-art books, 25 ordered pages displayed and forward callbacks checked; whole-book narration/content acceptance not claimed',
  external_pending: input.external_pending,
  verification: { gate_tests: 4, related_component_tests: 51, landscape_configurations: 114, scoped_types: 'PASS', scoped_lint_errors: 0, existing_img_lint_warning: 1, ai_style_findings: 0, full_web_types: 'NOT_PASSED: memory exhausted at 4GB and 5GB; relevant scoped types passed' },
});
console.log(JSON.stringify({ delivered: 15, cumulative_display_overrides: 131, original_empty_resolved: 129, remaining_empty: 66 }));
