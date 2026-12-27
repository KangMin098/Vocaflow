// art-src/game/phonics-finish-r36/deliver-legacy-reuse.cjs
// Publish only exact reuse/crop candidates with two meaning and finish PASS votes.
const fs = require('node:fs');
const path = require('node:path');
const { exactReviewPair, axes, sha } = require('./deliver-scenes.cjs');
const root = path.resolve(__dirname, '../../..');
const prefix = 'art-src/game/phonics-finish-r36/';
const read = file => fs.readFileSync(path.join(root, file));
const inputPath = prefix + 'legacy-reuse-01.input.json';
const inputBytes = read(inputPath), input = JSON.parse(inputBytes);
const reviewPaths = ['sol', 'terra'].map(name => prefix + `judge/${name}-legacy-reuse-01.json`);
const reviews = reviewPaths.map(file => JSON.parse(read(file)));
const tables = exactReviewPair(reviews, inputBytes, input.records.map(row => row.word));
for (const contract of [input.policy, input.exposure, input.factory]) if (sha(read(contract.path)) !== contract.sha256) throw Error('Reuse context changed');
const accepted = [], blocked = [], files = [];
for (const row of input.records) {
  if (sha(read(row.source.path)) !== row.source.sha256) throw Error('Original reused source changed');
  for (const candidate of row.candidates) if (sha(read(candidate.path)) !== candidate.sha256) throw Error('Reuse candidate changed');
  if (row.collision_check?.simultaneous_duplicate_groups.length) throw Error('Reused picture collides in actual choices');
  const [png, webp] = row.candidates;
  const votes = tables.map(table => table.get(row.word));
  for (const [index, vote] of votes.entries()) {
    if (reviews[index].policy_sha256 !== input.policy.sha256 || vote.meaning !== row.meaning || vote.source_png !== png.path || vote.source_png_sha256 !== png.sha256 || vote.input_webp !== webp.path || vote.input_sha256 !== webp.sha256) throw Error('Unbound reuse vote');
    if (!['PASS', 'HOLD', 'FAIL'].includes(vote.verdict) || !['PASS', 'HOLD', 'FAIL'].includes(vote.quality_verdict)) throw Error('Unknown reuse verdict');
    if (axes.some(axis => !['PASS', 'HOLD', 'FAIL'].includes(vote.quality_axes?.[axis]?.verdict))) throw Error('Six finish axes required');
  }
  if (!votes.every(vote => vote.verdict === 'PASS' && vote.quality_verdict === 'PASS' && axes.every(axis => vote.quality_axes[axis].verdict === 'PASS'))) {
    blocked.push({ word: row.word, votes: votes.map(vote => ({ meaning: vote.verdict, finish: vote.quality_verdict, reason: vote.reason })) });
    continue;
  }
  let picture = row.picture;
  if (!picture) {
    const dest = `apps/web/public/kids/media/phonics-island/pics/reviewed-r37/${row.word}.webp`;
    if (fs.existsSync(path.join(root, dest)) && sha(read(dest)) !== webp.sha256) throw Error('Different accepted reuse already exists');
    if (process.argv.includes('--publish')) {
      fs.mkdirSync(path.dirname(path.join(root, dest)), { recursive: true });
      if (!fs.existsSync(path.join(root, dest))) fs.writeFileSync(path.join(root, dest), read(webp.path));
    }
    files.push({ path: dest, sha256: webp.sha256, source: webp.path });
    picture = { src: dest.slice('apps/web/public'.length), x: 0, y: 0, columns: 1, rows: 1 };
  } else if ('apps/web/public' + picture.src !== webp.path || sha(read(webp.path)) !== webp.sha256) throw Error('Reuse display path differs from reviewed bytes');
  accepted.push({ word: row.word, meanings: [row.meaning], original: row.original, picture, source_sha256: webp.sha256 });
}
const generated = 'apps/web/src/lib/play-content/reviewed-phonics-restriction-reuse.generated.json';
const encoded = Buffer.from(JSON.stringify(accepted, null, 2) + '\n');
if (process.argv.includes('--publish')) {
  if (fs.existsSync(path.join(root, generated))) for (const old of JSON.parse(read(generated))) if (!accepted.some(row => JSON.stringify(old) === JSON.stringify(row))) throw Error('Previously delivered reuse must not change');
  fs.writeFileSync(path.join(root, generated), encoded);
  fs.writeFileSync(path.join(__dirname, 'legacy-reuse-delivery.json'), JSON.stringify({ input: { path: inputPath, sha256: sha(inputBytes) }, reviews: reviewPaths.map((file, index) => ({ path: file, sha256: sha(read(file)), git_sha256: sha(Buffer.from(read(file).toString('utf8').replace(/\r\n/g, '\n'))), configured_model: reviews[index].configured_model, response_model: reviews[index].response_model ?? null })), generated: { path: generated, sha256: sha(encoded) }, files, accepted, blocked, scope: 'Existing asset reuse only; app and whole-book acceptance separate' }, null, 2) + '\n');
}
console.log(JSON.stringify({ accepted: accepted.map(row => row.word), blocked }));
