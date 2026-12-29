// art-src/game/quality-r41/publish.test.cjs
const test = require('node:test'), assert = require('node:assert/strict');
const { requirePair, axes, sha } = require('./publish.cjs');
const bytes = Buffer.from('independent synthetic gate fixture, not a production acceptance');
const asset = { id: 'component', candidates: [{ path: 'source.png', sha256: 'png' }, { path: 'runtime.webp', sha256: 'webp' }] };
const input = { policy: { sha256: 'new-policy' }, user_reference: { sha256: 'user-reference' }, assets: [asset], captures: [{ name: 'actual-screen' }] };
const review = model => ({ configured_model: model, input_sha256: sha(bytes), policy_sha256: 'new-policy', reference_sha256: 'user-reference', verdict: 'PASS', minimum_reference_finish: 'PASS', required_axes: Object.fromEntries(axes.map(axis => [axis, { verdict: 'PASS' }])), assets: [{ id: 'component', verdict: 'PASS', source_png: 'source.png', source_png_sha256: 'png', input_webp: 'runtime.webp', input_sha256: 'webp' }], capture_names: ['actual-screen'] });
test('old-policy PASS or finish HOLD cannot be promoted to the new minimum', () => {
  const pair = [review('gpt-6.2-sol'), review('gpt-6.1-terra')];
  assert.doesNotThrow(() => requirePair(bytes, input, pair));
  for (const mutate of [row => { row.policy_sha256 = 'old-policy'; }, row => { row.minimum_reference_finish = 'HOLD'; }, row => { row.required_axes.screen_integration.verdict = 'HOLD'; }]) {
    const changed = structuredClone(pair); mutate(changed[0]); assert.throws(() => requirePair(bytes, input, changed));
  }
});
test('different reference, revision, missing screens and duplicate model selections are rejected', () => {
  for (const mutate of [pair => { pair[0].reference_sha256 = 'different'; }, pair => { pair[0].assets[0].input_sha256 = 'previous-revision'; }, pair => { pair[0].capture_names = []; }, pair => { pair[1].configured_model = pair[0].configured_model; }]) {
    const pair = [review('gpt-6.2-sol'), review('gpt-6.1-terra')]; mutate(pair); assert.throws(() => requirePair(bytes, input, pair));
  }
});
test('unchanged screen reuse must be explicitly declared and bound to prior evidence', () => {
  const inherited = { ...input, captures: [...input.captures, { name: 'unchanged-initial' }], required_direct_capture_names: ['actual-screen'], previous_input: { sha256: 'prior-coverage' } };
  const pair = [review('gpt-6.2-sol'), review('gpt-6.1-terra')];
  assert.throws(() => requirePair(bytes, inherited, pair));
  for (const item of pair) item.prior_coverage_sha256 = 'prior-coverage';
  assert.doesNotThrow(() => requirePair(bytes, inherited, pair));
  pair[0].prior_coverage_sha256 = 'different';
  assert.throws(() => requirePair(bytes, inherited, pair));
});
