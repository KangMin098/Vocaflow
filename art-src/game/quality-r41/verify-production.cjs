// art-src/game/quality-r41/verify-production.cjs
const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const { sha } = require('./publish.cjs');
const root = path.resolve(__dirname, '../../..'), prefix = 'art-src/game/quality-r41/';
const read = file => fs.readFileSync(path.join(root, file));
const json = file => JSON.parse(read(file));
const git = process.argv.includes('--git');
const normal = (file, b) => /\.(?:ts|tsx|css|json|cjs|mjs|md|svg)$/.test(file) ? Buffer.from(b.toString().replace(/\r\n/g, '\n')) : b;
let checks = 0;
function exact(ref, committed = git) {
  const bytes = read(ref.path);
  if (sha(bytes) !== ref.sha256) throw Error('Changed evidence: ' + ref.path);
  checks++;
  if (committed) {
    const bytesAtHead = cp.execFileSync('git', ['show', 'HEAD:' + ref.path], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
    if (sha(bytesAtHead) !== (ref.git_sha256 ?? sha(normal(ref.path, bytes)))) throw Error('Git differs: ' + ref.path);
    checks++;
  }
}
const inputPath = prefix + 'production-r2.input.json', bytes = read(inputPath), input = JSON.parse(bytes);
exact({ path: inputPath, sha256: sha(bytes) });
for (const ref of [input.policy, input.user_reference, input.previous_input, input.preview_delivery, input.preview_input, ...input.prior_reviews, ...input.assets, ...input.sources]) exact(ref);
for (const ref of [input.report, ...input.captures]) exact(ref, false);
const report = json(input.report.path);
if (report.failures.length || report.errors.length || report.missing.length || report.writes.length || report.results.length !== 20 || !report.production_adopted) throw Error('Incomplete production browser check');
if (report.expected_missing.length !== 2 || report.results.filter(row => !row.quality_candidate).length !== 2) throw Error('Missing explicit fallback evidence');
if (input.whole_book_accepted || input.actual_response_model !== null) throw Error('Unsupported acceptance/model claim');
const seen = new Set();
for (const [file, selected, priorFile] of [
  ['sol-production.json', 'gpt-6.2-sol', 'sol-preview-r4.json'],
  ['terra-production.json', 'gpt-6.1-terra', 'terra-preview-r4.json'],
]) {
  const ref = { path: prefix + 'judge/' + file, sha256: sha(read(prefix + 'judge/' + file)) };
  exact(ref);
  const vote = json(ref.path);
  if (vote.input_sha256 !== sha(bytes) || vote.selected_model !== selected || vote.actual_response_model !== null || vote.verdict !== 'PASS' || vote.new_floor_preserved !== true || vote.production_connection_pass !== true || vote.asset_sha_verified !== true || vote.source_review?.verdict !== 'PASS' || vote.issues.length || vote.reused_review_sha256 !== sha(read(prefix + 'judge/' + priorFile))) throw Error('Independent production gate HOLD: ' + file);
  if (input.required_direct_capture_names.some(name => !vote.direct_captures.includes(name))) throw Error('Missing direct production coverage: ' + file);
  seen.add(selected); checks++;
}
if (seen.size !== 2) throw Error('Distinct selected reviewers required');
const statusPath = prefix + 'production-status.json', status = json(statusPath);
exact({ path: statusPath, sha256: sha(read(statusPath)) });
exact(status.input);
for (const ref of status.reviews) exact(ref);
if (status.input.sha256 !== sha(bytes) || status.status !== 'NEW_FLOOR_PRODUCTION_CONNECTION_PASS' || status.app_connected !== true || status.whole_app_accepted || status.whole_book_accepted || status.physical_pad_touch || status.live_auth_and_audio || status.pip_demo_verified) throw Error('Unsupported completion claim');
cp.execFileSync(process.execPath, [path.join(__dirname, 'verify-preview.cjs'), '--source-commit=' + input.preview_source_commit, ...(git ? ['--git'] : [])], { cwd: root, stdio: 'inherit' });
console.log(JSON.stringify({ checks, production_connection: 'PASS', new_floor_preserved: true, browser_captures: 20, git_verified: git, physical_device: false, live_auth_audio: false, whole_book: false }));
