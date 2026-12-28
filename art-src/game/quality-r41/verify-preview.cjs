// art-src/game/quality-r41/verify-preview.cjs
// Preserve exact preview provenance even after the production component is connected.
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { requirePair, sha } = require('./publish.cjs');
const root = path.resolve(__dirname, '../../..'), prefix = 'art-src/game/quality-r41/';
const read = file => fs.readFileSync(path.join(root, file)), json = file => JSON.parse(read(file));
const sourceCommit = process.argv.find(value => value.startsWith('--source-commit='))?.slice(16);
const git = process.argv.includes('--git');
const normalized = (file, bytes) => /\.(?:ts|tsx|css|json|cjs|mjs|md|svg)$/.test(file) ? Buffer.from(bytes.toString('utf8').replace(/\r\n/g, '\n')) : bytes;
const gitRead = (file, commit = 'HEAD') => execFileSync('git', ['show', commit + ':' + file], { cwd: root, maxBuffer: 32 * 1024 * 1024 });
let checks = 0;
function exact(ref) {
  const bytes = read(ref.path);
  if (sha(bytes) !== ref.sha256) throw Error('Changed evidence: ' + ref.path);
  checks++;
  if (git) { if (sha(gitRead(ref.path)) !== (ref.git_sha256 ?? sha(normalized(ref.path, bytes)))) throw Error('Git differs: ' + ref.path); checks++; }
}
const delivery = json(prefix + 'delivery.json'), inputBytes = read(delivery.input.path), input = JSON.parse(inputBytes);
for (const ref of [delivery.input, delivery.policy, delivery.user_reference, delivery.generated, ...delivery.files, ...delivery.reviews]) exact(ref);
requirePair(inputBytes, input, delivery.reviews.map(ref => json(ref.path)));
for (const ref of delivery.preview_sources) {
  if (sourceCommit) {
    if (sha(gitRead(ref.path, sourceCommit)) !== ref.git_sha256) throw Error('Historical preview source differs: ' + ref.path);
    checks++;
  } else exact(ref);
}
for (const asset of input.assets) for (const ref of [...asset.references, ...asset.candidates]) exact(ref);
for (const ref of [input.report, ...input.captures]) { if (sha(read(ref.path)) !== ref.sha256) throw Error('Changed capture/report'); checks++; }
for (const ref of [input.production_plan, input.previous_input, ...input.previous_reviews, input.guide_condition_matches_actual_app, ...(input.layout_amendment ? [input.layout_amendment] : [])]) exact(ref);
console.log(JSON.stringify({ checks, assets: delivery.files.length, new_floor_preview: 'PASS', direct_changed_captures: input.required_direct_capture_names?.length ?? input.captures.length, complete_technical_cases: input.captures.length, git_verified: git, source_commit: sourceCommit ?? null, production_adopted: false }));
