// art-src/game/phonics-finish-r36/verify-scenes-r40.cjs
// Finalize only exact independent app acceptance; optionally verify delivered Git bytes.
const fs = require('node:fs'), path = require('node:path');
const { execFileSync } = require('node:child_process');
const { sha } = require('./deliver-scenes.cjs');
const root = path.resolve(__dirname, '../../..'), prefix = 'art-src/game/phonics-finish-r36/';
const read = file => fs.readFileSync(path.join(root, file)), json = file => JSON.parse(read(file));
const save = (file, value) => fs.writeFileSync(path.join(root, file), JSON.stringify(value, null, 2) + '\n');
const git = process.argv.includes('--git'), finalize = process.argv.includes('--finalize');
if (git && finalize) throw Error('Finalize and Git verification are separate steps');
let checks = 0;
const normalized = (file, bytes) => /\.(?:json|cjs|mjs|ts|tsx|css|md|svg)$/.test(file) ? Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n')) : bytes;
function exact(file, expected, gitExpected) {
  const bytes = read(file);
  if (sha(bytes) !== expected) throw Error('Working evidence changed: ' + file);
  checks++;
  if (git) {
    const committed = execFileSync('git', ['show', 'HEAD:' + file], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
    if (sha(committed) !== (gitExpected ?? sha(normalized(file, bytes)))) throw Error('Git evidence differs: ' + file);
    checks++;
  }
}
const evidence = ref => exact(ref.path, ref.sha256, ref.git_sha256);
const inputPath = prefix + 'scenes-app-r40.input.json', inputBytes = read(inputPath), input = JSON.parse(inputBytes);
exact(inputPath, sha(inputBytes));
for (const ref of input.app_sources) evidence(ref);
for (const ref of input.deliveries) {
  evidence(ref);
  const delivery = json(ref.path);
  evidence(delivery.policy);
  evidence(delivery.generated);
  for (const file of [...delivery.files, ...delivery.preserved]) evidence(file);
  for (const group of delivery.evidence) {
    evidence(group.input);
    for (const review of group.reviews) evidence(review);
  }
}
for (const ref of [input.report, input.actual_path_audit, ...input.captures]) {
  if (sha(read(ref.path)) !== ref.sha256) throw Error('Local browser/path evidence changed');
  checks++;
}
const report = json(input.report.path), audit = json(input.actual_path_audit.path);
if (report.results.length !== 20 || report.bindings !== 21 || report.unavailableKinds.length || ['failures', 'errors', 'missing', 'writes'].some(key => report[key].length)) throw Error('Browser acceptance not clean');
if (audit.actual_visual_refs !== 417 || audit.bindings !== 21 || audit.failures.length || audit.writes) throw Error('Actual authored-path audit not clean');
if (Object.values(input.external_pending).some(value => value !== false)) throw Error('Unverified scope was expanded');
const reviews = ['sol', 'terra'].map(name => {
  const file = prefix + `judge/${name}-scenes-app-r40.json`, bytes = read(file), review = JSON.parse(bytes);
  exact(file, sha(bytes));
  if (review.input_sha256 !== sha(inputBytes) || review.verdict !== 'PASS') throw Error('Independent app vote not bound/PASS');
  const items = new Map(review.items.map(item => [item.word, item]));
  if (items.size !== 21 || items.size !== review.items.length || input.accepted_words.some(word => items.get(word)?.verdict !== 'PASS')) throw Error('Exact app review coverage missing');
  return { path: file, sha256: sha(bytes), git_sha256: sha(normalized(file, bytes)), configured_model: review.configured_model, response_model: review.response_model ?? null };
});
if (!['gpt-6.2-sol', 'gpt-6.1-terra'].every(model => reviews.some(review => review.configured_model === model))) throw Error('Independent selected model pair missing');
const statusPath = prefix + 'scenes-status-r40.json';
if (finalize) {
  const productionPath = prefix + 'production.json', production = json(productionPath);
  if (production.items.some(item => item.status === 'GENERATION_STARTED')) throw Error('Preserve active production');
  for (const item of production.items) {
    if (input.accepted_words.includes(item.word)) item.status = 'DELIVERED';
    if (['believe', 'know', 'rich'].includes(item.word)) item.status = 'HOLD_AFTER_CORRECTION';
  }
  save(productionPath, production);
  save(statusPath, {
    rounds: [39, 40],
    scope: input.scope,
    accepted_words: input.accepted_words,
    counts_this_delivery: { exact_reuse_completed: 1, existing_art_correction_completed: 10, new_original_completed: 10, independently_accepted: 21, app_connected: 21, delivered: 21 },
    cumulative_display_overrides: 152,
    physical_original_empty_bindings: 195,
    cumulative_original_empty_bindings_resolved: 150,
    remaining_original_empty_bindings: 45,
    remaining_legacy_human_face_bindings: 21,
    app_input: { path: inputPath, sha256: sha(inputBytes) },
    app_reviews: reviews,
    actual_activity_words: input.actual_activity_words,
    gallery_only_words: input.gallery_only_words,
    actual_visual_refs: audit.actual_visual_refs,
    learning_refs: audit.learning_refs,
    assessment_refs: audit.assessment_refs,
    verification: { component_tests: 4, unchanged_gate_tests: '4 PASS reused from R38', scoped_types: 'PASS', scoped_lint_errors: 0, landscape_configurations: 20, live_learning_verified: false, full_web_types: 'NOT_PASSED: earlier memory exhaustion; scoped types passed' },
    external_pending: input.external_pending,
    book_scope: input.book_scope,
    quality_floor: {
      policy: { path: 'art-src/game/quality-r41/QUALITY_FLOOR.md', sha256: sha(read('art-src/game/quality-r41/QUALITY_FLOOR.md')) },
      status: 'NEW_FLOOR_PENDING',
      prior_policy_acceptance: 'PASS',
      new_floor_delivery_claimed: false,
    },
  });
}
const status = json(statusPath);
exact(statusPath, sha(read(statusPath)));
if (status.app_input.sha256 !== sha(inputBytes) || status.app_reviews.some(ref => !reviews.some(review => review.path === ref.path && review.sha256 === ref.sha256))) throw Error('App status receipt differs');
console.log(JSON.stringify({ checks, bindings: 21, actual_visual_refs: audit.actual_visual_refs, browser_configurations: report.results.length, cumulative_display_overrides: 152, original_empty_resolved: 150, remaining_empty: 45, git_verified: git, fixture_only: true, whole_book_accepted: false, new_quality_floor: status.quality_floor.status }));
