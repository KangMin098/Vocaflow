// art-src/game/quality-r41/publish.cjs
// Exact new-floor pair and all seven axes are mandatory before connection eligibility.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '../../..'), prefix = 'art-src/game/quality-r41/';
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const axes = ['learning_accuracy', 'materials', 'lighting_depth', 'color_composition', 'character_object_craft', 'screen_integration', 'delivery_originality'];
function requirePair(inputBytes, input, reviews) {
  if (reviews.length !== 2 || new Set(reviews.map(row => row.configured_model)).size !== 2 || !['gpt-6.2-sol', 'gpt-6.1-terra'].every(model => reviews.some(row => row.configured_model === model))) throw Error('Independent selected pair required');
  for (const review of reviews) {
    if (review.input_sha256 !== sha(inputBytes) || review.policy_sha256 !== input.policy.sha256 || review.reference_sha256 !== input.user_reference.sha256) throw Error('Different input, policy or user reference');
    if (review.verdict !== 'PASS' || review.minimum_reference_finish !== 'PASS' || axes.some(axis => review.required_axes?.[axis]?.verdict !== 'PASS')) throw Error('New quality floor not accepted on every axis');
    const items = new Map(review.assets.map(row => [row.id, row]));
    if (items.size !== input.assets.length || items.size !== review.assets.length) throw Error('Exact asset coverage required');
    for (const asset of input.assets) {
      const item = items.get(asset.id), [png, webp] = asset.candidates;
      if (!item || item.verdict !== 'PASS' || item.source_png !== png.path || item.source_png_sha256 !== png.sha256 || item.input_webp !== webp.path || item.input_sha256 !== webp.sha256) throw Error('Asset revision or bytes not accepted');
    }
    const allNames = input.captures.map(capture => capture.name), required = input.required_direct_capture_names ?? allNames;
    if (new Set(review.capture_names).size !== review.capture_names.length || review.capture_names.some(name => !allNames.includes(name)) || required.some(name => !review.capture_names.includes(name))) throw Error('Declared direct screen coverage missing');
    if (review.capture_names.length < allNames.length && review.prior_coverage_sha256 !== input.previous_input?.sha256) throw Error('Bound unchanged-coverage reuse required');
  }
}
module.exports = { requirePair, sha, axes };
if (require.main === module) {
  const read = file => fs.readFileSync(path.join(root, file)), json = file => JSON.parse(read(file));
  const exact = ref => { if (sha(read(ref.path)) !== ref.sha256) throw Error('Bound bytes changed: ' + ref.path); };
  const revision = process.argv.find(value => value.startsWith('--revision='))?.slice(11) ?? 'r4';
  if (!['r2', 'r3', 'r4'].includes(revision)) throw Error('Explicit reviewed revision r2/r3/r4 required');
  const inputPath = prefix + `preview-${revision}.input.json`, bytes = read(inputPath), input = JSON.parse(bytes);
  const reviewPaths = ['sol', 'terra'].map(name => prefix + `judge/${name}-preview-${revision}.json`), reviews = reviewPaths.map(json);
  requirePair(bytes, input, reviews);
  for (const ref of [input.policy, input.user_reference, input.production_plan, input.previous_input, ...input.previous_reviews, input.guide_condition_matches_actual_app, input.report, ...input.captures, ...input.app_sources]) exact(ref);
  if (input.layout_amendment) exact(input.layout_amendment);
  for (const asset of input.assets) for (const ref of [...asset.references, ...asset.candidates]) exact(ref);
  const report = json(input.report.path);
  if (report.results.length !== 20 || ['failures', 'errors', 'missing', 'writes'].some(key => report[key].length)) throw Error('Technical preview not clean');
  const names = { 'stage-desk-island3-quality-r41': 'stage', 'letter-tile-material-r41-r2': 'tile', 'progress-rail-material-r41': 'rail' };
  const assets = {}, files = [];
  for (const asset of input.assets) {
    const name = names[asset.id], source = asset.candidates[1];
    if (!name) throw Error('Unknown component');
    const target = `apps/web/public/kids/papercut/quality-r41/${name}.webp`;
    if (fs.existsSync(path.join(root, target)) && sha(read(target)) !== source.sha256) throw Error('Preserve previously published bytes');
    if (process.argv.includes('--publish')) { fs.mkdirSync(path.dirname(path.join(root, target)), { recursive: true }); fs.writeFileSync(path.join(root, target), read(source.path)); }
    assets[name] = { src: target.slice('apps/web/public'.length), w: source.size[0], h: source.size[1] };
    files.push({ path: target, sha256: source.sha256, source: source.path });
  }
  const generated = 'apps/web/src/components/kids/papercut/game-art/reviewed-letter-material-r41.generated.json';
  const encoded = Buffer.from(JSON.stringify(assets, null, 2) + '\n');
  if (process.argv.includes('--publish')) {
    fs.writeFileSync(path.join(root, generated), encoded);
    const preview_sources = input.app_sources.map(ref => ({ ...ref, git_sha256: sha(/\.(?:ts|tsx|css|json|cjs|mjs|svg)$/.test(ref.path) ? Buffer.from(read(ref.path).toString('utf8').replace(/\r\n/g, '\n')) : read(ref.path)) }));
    fs.writeFileSync(path.join(__dirname, 'delivery.json'), JSON.stringify({ policy: input.policy, user_reference: input.user_reference, input: { path: inputPath, sha256: sha(bytes) }, reviews: reviewPaths.map((file, index) => ({ path: file, sha256: sha(read(file)), git_sha256: sha(Buffer.from(read(file).toString('utf8').replace(/\r\n/g, '\n'))), configured_model: reviews[index].configured_model, response_model: reviews[index].response_model ?? null })), preview_sources, files, generated: { path: generated, sha256: sha(encoded) }, eligibility: 'NEW_FLOOR_PREVIEW_PASS', app_connected: false, production_app_verified: false, whole_book_accepted: false }, null, 2) + '\n');
  }
  console.log(JSON.stringify({ new_floor_preview: 'PASS', eligible_assets: files.length, published: process.argv.includes('--publish'), app_connected: false }));
}
