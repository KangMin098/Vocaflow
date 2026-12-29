// art-src/game/phonics-finish-r36/verify-unit-app-r38.cjs
// Exact art and settled app evidence, independent acceptance and optional Git binding.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { sha } = require('./deliver-scenes.cjs');
const root = path.resolve(__dirname, '../../..'), prefix = 'art-src/game/phonics-finish-r36/';
const read = file => fs.readFileSync(path.join(root, file));
const json = file => JSON.parse(read(file));
const git = process.argv.includes('--git');
const text = file => /\.(?:json|cjs|mjs|ts|tsx|css|md)$/.test(file);
const normalized = (file, bytes) => text(file) ? Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n')) : bytes;
let checks = 0;
function exact(file, expected, gitExpected) {
  const working = read(file);
  if (sha(working) !== expected) throw Error('Working evidence changed: ' + file);
  checks++;
  if (git) {
    const committed = execFileSync('git', ['show', 'HEAD:' + file], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
    if (sha(committed) !== (gitExpected ?? sha(normalized(file, working)))) throw Error('Git evidence differs: ' + file);
    checks++;
  }
}
function evidence(ref) { exact(ref.path, ref.sha256, ref.git_sha256); }
const inputPath = prefix + 'unit-app-r38-r2.input.json', inputBytes = read(inputPath), input = JSON.parse(inputBytes);
exact(inputPath, sha(inputBytes));
for (const ref of input.app_sources) evidence(ref);
for (const ref of input.deliveries) evidence(ref);
evidence(input.supersedes);
evidence(input.prior_review);
for (const ref of [input.report, ...input.captures]) {
  // Browser output stays in the local evidence directory, outside the delivery tree.
  if (sha(read(ref.path)) !== ref.sha256) throw Error('Capture/report changed: ' + ref.path);
  checks++;
}
const report = json(input.report.path);
if (report.results.length !== 114 || ['failures', 'errors', 'unexpected_missing', 'writes', 'secondary_findings'].some(key => report[key].length)) throw Error('Graphics run not clean');
if (report.missing_quiz_audio.length !== 5 || input.external_pending.whole_book_content_accepted !== false || input.external_pending.physical_pad_touch !== false) throw Error('Unverified scope was changed');
const pageCount = input.book_sequences.reduce((n, book) => n + book.pages.length, 0);
if (pageCount !== 25 || input.book_sequences.length !== 5) throw Error('Authored five-day books changed');
for (const ref of input.deliveries) {
  const delivery = json(ref.path);
  if (delivery.policy) evidence(delivery.policy);
  evidence(delivery.generated);
  for (const file of [...delivery.files, ...(delivery.preserved ?? [])]) evidence(file);
  if (delivery.evidence) for (const group of delivery.evidence) {
    evidence(group.input);
    for (const review of group.reviews) evidence(review);
  }
  if (delivery.input) {
    evidence(delivery.input);
    for (const review of delivery.reviews) evidence(review);
    for (const row of delivery.accepted) exact('apps/web/public' + row.picture.src, row.source_sha256);
  }
}
const status = json(prefix + 'unit-status-r38.json'), models = new Set();
for (const name of ['sol', 'terra']) {
  const file = prefix + `judge/${name}-unit-app-r38-r2.json`, review = json(file);
  const receipt = status.app_reviews.find(ref => ref.path === file);
  if (!receipt) throw Error('Missing review receipt');
  evidence(receipt);
  if (review.input_sha256 !== sha(inputBytes) || review.verdict !== 'PASS') throw Error('Independent app review is not accepted for these bytes');
  const items = new Map(review.items.map(item => [item.word, item]));
  if (items.size !== review.items.length || items.size !== input.accepted_words.length || input.accepted_words.some(word => items.get(word)?.verdict !== 'PASS')) throw Error('Incomplete app review coverage');
  models.add(review.configured_model);
  checks++;
}
if (models.size !== 2 || !['gpt-6.2-sol', 'gpt-6.1-terra'].every(model => models.has(model))) throw Error('Independent selected models differ from contract');
console.log(JSON.stringify({ checks, connected: input.accepted_words.length, original_empty_resolved: status.cumulative_original_empty_bindings_resolved, browser_configurations: report.results.length, book_pages: pageCount, git_verified: git, fixture_only: true, whole_book_accepted: false, missing_quiz_audio: report.missing_quiz_audio.length }));
