// art-src/game/phonics-finish-r36/deliver-scenes.cjs
// Exact-byte publication gate; meaning acceptance and finish acceptance are separate.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..');
const prefix = 'art-src/game/phonics-finish-r36/';
const models = ['gpt-6.2-sol', 'gpt-6.1-terra'];
const axes = ['meaning', 'style', 'craftsmanship', 'small_size', 'delivery', 'originality_restrictions'];
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function exactReviewPair(reviews, inputBytes, coverage) {
  if (reviews.length !== 2 || !models.every(model => reviews.some(r => r.configured_model === model))) throw Error('Two different independent selections required');
  return reviews.map(review => {
    if (review.input_sha256 !== sha(inputBytes)) throw Error('Review input changed');
    const items = new Map(review.items.map(item => [item.word, item]));
    if (items.size !== review.items.length || items.size !== coverage.length || coverage.some(word => !items.has(word))) throw Error('Exact review coverage required');
    return items;
  });
}

function acceptScene(row, semantic, quality, read, policySha) {
  const [png, webp] = row.candidates;
  if (!row.technical_ok || !png?.path.endsWith('.png') || !webp?.path.endsWith('.webp') || png.size.some(n => n < 1024) || webp.size.some(n => n !== 512)) throw Error('Delivery dimensions or alpha contract missing');
  if (row.reuse_picture && (webp.path !== 'apps/web/public' + row.reuse_picture.src || row.reuse_picture.x !== 0 || row.reuse_picture.y !== 0 || row.reuse_picture.columns !== 1 || row.reuse_picture.rows !== 1 || row.reuse_collision_check?.simultaneous_duplicate_groups?.length !== 0)) throw Error('Exact reuse path or choice collision contract differs');
  for (const file of [...row.candidates, ...row.references]) if (sha(read(file.path)) !== file.sha256) throw Error('Candidate or reused reference changed');
  if (semantic.length !== 2 || quality.length !== 2) throw Error('Both review pairs required');
  for (const vote of semantic) {
    if (!vote || vote.word !== row.word || vote.meaning !== row.meaning || vote.source_png !== png.path || vote.source_png_sha256 !== png.sha256 || vote.input_webp !== webp.path || vote.input_sha256 !== webp.sha256) throw Error('Unbound meaning vote');
    if (!['PASS', 'HOLD', 'FAIL'].includes(vote.verdict)) throw Error('Unknown meaning verdict');
  }
  for (const { vote, review } of quality) {
    if (!vote || vote.word !== row.word || review.policy_sha256 !== policySha || vote.source_png_sha256 !== png.sha256 || (vote.runtime_sha256 ?? vote.input_sha256) !== webp.sha256) throw Error('Unbound quality vote');
    if (!['PASS', 'HOLD', 'FAIL'].includes(vote.quality_verdict)) throw Error('Unknown quality verdict');
    const ratings = vote.quality_axes ?? vote.axes;
    if (!ratings || axes.some(axis => !['PASS', 'HOLD', 'FAIL'].includes(typeof ratings[axis] === 'string' ? ratings[axis] : ratings[axis]?.verdict))) throw Error('Six quality axes required');
  }
  return semantic.every(vote => vote.verdict === 'PASS') && quality.every(({ vote }) => vote.quality_verdict === 'PASS' && axes.every(axis => {
    const rating = (vote.quality_axes ?? vote.axes)[axis];
    return (typeof rating === 'string' ? rating : rating.verdict) === 'PASS';
  }));
}

module.exports = { acceptScene, exactReviewPair, axes, sha };

if (require.main === module) {
  const round = Number(process.argv.find(arg => arg.startsWith('--round='))?.slice(8) ?? 37);
  if (!Number.isInteger(round) || round < 37 || round > 99) throw Error('Explicit graphics round must be37..99');
  const suffix = round === 37 ? '' : `-r${round}`;
  const read = file => fs.readFileSync(path.join(root, file));
  const json = file => JSON.parse(read(file));
  const policyPath = prefix + 'QUALITY_BAR.md';
  const policySha = sha(read(policyPath));
  const plan = json(prefix + `scene-publication${suffix}.json`);
  const cache = new Map();
  function load(inputPath, kind) {
    const key = kind + ':' + inputPath;
    if (cache.has(key)) return cache.get(key);
    const bytes = read(inputPath), input = JSON.parse(bytes);
    const stem = path.basename(inputPath).replace('.input.json', '');
    const reviewPaths = ['sol', 'terra'].map(name => prefix + `judge/${name}-${stem}.json`);
    const reviews = reviewPaths.map(json);
    const tables = exactReviewPair(reviews, bytes, input.records.map(row => row.word));
    if (kind === 'meaning' && sha(read(input.source_design.path)) !== input.source_design.sha256) throw Error('Authored meaning contract changed');
    if (input.policy && (input.policy.path !== policyPath || input.policy.sha256 !== policySha)) throw Error('Finish policy changed');
    const result = { inputPath, bytes, input, reviews, reviewPaths, tables };
    cache.set(key, result);
    return result;
  }
  const previousPaths = ['reviewed-phonics-pictures.generated.json', ...Array.from({ length: round - 34 }, (_, index) => `reviewed-phonics-pictures-r${index + 34}.generated.json`)].map(file => 'apps/web/src/lib/play-content/' + file);
  const oldWords = new Set(previousPaths.flatMap(file => json(file).map(row => row.word)));
  const seen = new Set(), accepted = [], blocked = [], files = [];
  for (const entry of plan.entries) {
    if (seen.has(entry.word) || oldWords.has(entry.word)) throw Error('Duplicate or previously delivered word');
    seen.add(entry.word);
    const semantic = load(entry.meaning_input, 'meaning');
    const row = semantic.input.records.find(record => record.word === entry.word);
    if (!row) throw Error('Word absent from exact meaning input');
    const meaningVotes = semantic.tables.map(table => table.get(row.word));
    if (!entry.quality_input) {
      blocked.push({ word: row.word, reason: 'Independent six-axis finish review not completed', meaning: meaningVotes.map(vote => vote.verdict) });
      continue;
    }
    const quality = load(entry.quality_input, entry.quality_input === entry.meaning_input ? 'meaning' : 'quality');
    const qualityRow = quality.input.records.find(record => record.word === entry.word);
    if (!qualityRow || JSON.stringify(qualityRow.candidates) !== JSON.stringify(row.candidates)) throw Error('Finish review is for another revision');
    const qualityVotes = quality.tables.map((table, index) => ({ vote: table.get(row.word), review: quality.reviews[index] }));
    if (!acceptScene(row, meaningVotes, qualityVotes, read, policySha)) {
      blocked.push({ word: row.word, reason: 'Independent meaning or finish vote is HOLD/FAIL', meaning: meaningVotes.map(vote => vote.verdict), quality: qualityVotes.map(({ vote }) => vote.quality_verdict) });
      continue;
    }
    const rawDest = row.reuse_picture ? row.candidates[0].path : prefix + `assets/scenes/${row.word}.png`;
    const runtimeDest = row.reuse_picture ? row.candidates[1].path : `apps/web/public/kids/media/phonics-island/pics/reviewed-r${round}/${row.word}.webp`;
    for (const [candidate, destination] of [[row.candidates[0], rawDest], [row.candidates[1], runtimeDest]]) {
      if (fs.existsSync(path.join(root, destination)) && sha(read(destination)) !== candidate.sha256) throw Error('Existing accepted file cannot be overwritten');
      if (process.argv.includes('--publish')) {
        fs.mkdirSync(path.dirname(path.join(root, destination)), { recursive: true });
        if (!fs.existsSync(path.join(root, destination))) fs.writeFileSync(path.join(root, destination), read(candidate.path));
      }
      if (process.argv.includes('--publish') && sha(read(destination)) !== candidate.sha256) throw Error('Published SHA mismatch');
      files.push({ word: row.word, path: destination, source_candidate: candidate.path, sha256: candidate.sha256, size: candidate.size, ...(row.reuse_picture ? { existing_reused_file: true } : {}) });
    }
    accepted.push({ word: row.word, meanings: [row.meaning], original: row.original, picture: { src: runtimeDest.slice('apps/web/public'.length), x: 0, y: 0, columns: 1, rows: 1 }, source_sha256: row.candidates[1].sha256 });
  }
  const generated = `apps/web/src/lib/play-content/reviewed-phonics-pictures-r${round}.generated.json`;
  if (fs.existsSync(path.join(root, generated))) {
    for (const previous of json(generated)) {
      if (!accepted.some(row => JSON.stringify(row) === JSON.stringify(previous))) throw Error('Previously delivered R37 binding cannot disappear or change');
    }
  }
  const encoded = Buffer.from(JSON.stringify(accepted, null, 2) + '\n');
  const evidence = [...cache.values()].map(({ inputPath, bytes, reviews, reviewPaths }) => ({
    input: { path: inputPath, sha256: sha(bytes) },
    reviews: reviewPaths.map((file, index) => ({ path: file, sha256: sha(read(file)), git_sha256: sha(Buffer.from(read(file).toString('utf8').replace(/\r\n/g, '\n'))), configured_model: reviews[index].configured_model, response_model: reviews[index].response_model ?? null }))
  }));
  if (process.argv.includes('--publish')) {
    fs.writeFileSync(path.join(root, generated), encoded);
    fs.writeFileSync(path.join(__dirname, `scenes-delivery${suffix}.json`), JSON.stringify({ round, scope: 'Exact original picture overrides; app and whole-book acceptance separate', policy: { path: policyPath, sha256: policySha }, evidence, preserved: previousPaths.map(file => ({ path: file, sha256: sha(read(file)) })), files, generated: { path: generated, sha256: sha(encoded) }, accepted, blocked }, null, 2) + '\n');
  }
  console.log(JSON.stringify({ accepted: accepted.length, blocked, previous_preserved: oldWords.size, published: process.argv.includes('--publish') }));
}
