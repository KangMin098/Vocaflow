// art-src/game/phonics-finish-r36/verify-scenes.cjs
// Verify publication bytes and both independent app votes, optionally in Git HEAD.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { sha } = require('./deliver-scenes.cjs');
const root = path.resolve(__dirname, '../../..');
const prefix = 'art-src/game/phonics-finish-r36/';
const read = file => fs.readFileSync(path.join(root, file));
const json = file => JSON.parse(read(file));
let checks = 0;
function exact(file, expected, gitExpected = expected) {
  if (sha(read(file)) !== expected) throw Error('Working bytes changed: ' + file);
  checks++;
  if (process.argv.includes('--git')) {
    const bytes = execFileSync('git', ['show', 'HEAD:' + file], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
    if (sha(bytes) !== gitExpected) throw Error('Git bytes differ from accepted bytes: ' + file);
    checks++;
  }
}
const delivery = json(prefix + 'scenes-delivery.json');
exact(delivery.policy.path, delivery.policy.sha256);
exact(delivery.generated.path, delivery.generated.sha256);
for (const file of [...delivery.files, ...delivery.preserved]) exact(file.path, file.sha256);
for (const evidence of delivery.evidence) {
  exact(evidence.input.path, evidence.input.sha256);
  for (const file of evidence.reviews) exact(file.path, file.sha256, file.git_sha256);
}
const inputPath = prefix + 'scenes-app.input.json';
const inputBytes = read(inputPath), input = JSON.parse(inputBytes);
exact(inputPath, sha(inputBytes));
exact(input.delivery.path, input.delivery.sha256);
for (const file of input.app_sources) {
  exact(file.path, file.sha256, sha(Buffer.from(read(file.path).toString('utf8').replace(/\r\n/g, '\n'))));
}
for (const file of [input.report, ...input.captures]) {
  if (sha(read(file.path)) !== file.sha256) throw Error('App capture/report changed: ' + file.path);
  checks++;
}
const report = json(input.report.path);
if (['failures', 'errors', 'missing', 'writes'].some(key => report[key].length)) throw Error('Browser verification is not clean');
const selections = new Set();
const status = json(prefix + 'scenes-status.json');
for (const name of ['sol', 'terra']) {
  const file = prefix + `judge/${name}-scenes-app.json`, review = json(file);
  const receipt = status.app_reviews.find(item => item.path === file);
  if (!receipt) throw Error('App review receipt missing');
  exact(file, receipt.sha256, receipt.git_sha256);
  if (review.input_sha256 !== sha(inputBytes) || review.verdict !== 'PASS') throw Error('App vote not bound or not PASS');
  selections.add(review.configured_model);
  const items = new Map(review.items.map(row => [row.word, row]));
  if (items.size !== review.items.length || items.size !== input.accepted_words.length || input.accepted_words.some(word => items.get(word)?.verdict !== 'PASS')) throw Error('App review coverage mismatch');
  checks++;
}
if (selections.size !== 2 || !['gpt-6.2-sol', 'gpt-6.1-terra'].every(model => selections.has(model))) throw Error('Independent app pair missing');
console.log(JSON.stringify({ checks, assets: delivery.accepted.length, browser_configurations: report.results.length, git_verified: process.argv.includes('--git'), fixture_only: true, whole_book_accepted: false }));
