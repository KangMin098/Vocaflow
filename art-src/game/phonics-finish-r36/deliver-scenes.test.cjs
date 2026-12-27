// art-src/game/phonics-finish-r36/deliver-scenes.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { acceptScene, exactReviewPair, axes, sha } = require('./deliver-scenes.cjs');
function fixture() {
  const files = { 'source.png': Buffer.from('raw1024'), 'runtime.webp': Buffer.from('padded512'), 'reference.webp': Buffer.from('reused') };
  const row = { word: 'borrow', meaning: '빌리다', technical_ok: true, candidates: [{ path: 'source.png', sha256: sha(files['source.png']), size: [1254, 1254] }, { path: 'runtime.webp', sha256: sha(files['runtime.webp']), size: [512, 512] }], references: [{ path: 'reference.webp', sha256: sha(files['reference.webp']) }] };
  const vote = { word: row.word, meaning: row.meaning, source_png: row.candidates[0].path, source_png_sha256: row.candidates[0].sha256, input_webp: row.candidates[1].path, input_sha256: row.candidates[1].sha256, verdict: 'PASS', quality_verdict: 'PASS', quality_axes: Object.fromEntries(axes.map(axis => [axis, { verdict: 'PASS', evidence: 'Observed exact candidate' }])) };
  return { row, semantic: [structuredClone(vote), structuredClone(vote)], quality: [0, 1].map(() => ({ vote: structuredClone(vote), review: { policy_sha256: 'policy' } })), read: file => files[file], files };
}
test('meaning PASS alone cannot publish an unfinished or changed candidate', () => {
  const f = fixture();
  assert.equal(acceptScene(f.row, f.semantic, f.quality, f.read, 'policy'), true);
  f.quality[1].vote.quality_axes.craftsmanship.verdict = 'HOLD';
  assert.equal(acceptScene(f.row, f.semantic, f.quality, f.read, 'policy'), false);
  f.quality[1].vote.quality_axes.craftsmanship.verdict = 'PASS';
  f.semantic[1].verdict = 'FAIL';
  assert.equal(acceptScene(f.row, f.semantic, f.quality, f.read, 'policy'), false);
  f.semantic[1].verdict = 'PASS';
  f.files['runtime.webp'] = Buffer.from('different final bytes');
  assert.throws(() => acceptScene(f.row, f.semantic, f.quality, f.read, 'policy'), /changed/);
});
test('a review for another revision, sense, source or policy is rejected', () => {
  for (const mutate of [
    f => { f.semantic[1].meaning = '빌려주다'; },
    f => { f.semantic[1].input_webp = 'other.webp'; },
    f => { f.quality[1].vote.input_sha256 = 'old-revision'; },
    f => { f.quality[1].review.policy_sha256 = 'old-policy'; },
    f => { delete f.quality[1].vote.quality_axes.small_size; },
    f => { f.row.candidates[0].size = [512, 512]; },
    f => { f.files['reference.webp'] = Buffer.from('changed reference'); }
  ]) {
    const f = fixture(); mutate(f);
    assert.throws(() => acceptScene(f.row, f.semantic, f.quality, f.read, 'policy'));
  }
});
test('independence, input SHA and exact nonduplicate coverage are mandatory', () => {
  const input = Buffer.from('frozen input');
  const reviews = ['gpt-6.2-sol', 'gpt-6.1-terra'].map(configured_model => ({ configured_model, input_sha256: sha(input), items: [{ word: 'borrow' }] }));
  assert.equal(exactReviewPair(reviews, input, ['borrow']).length, 2);
  assert.throws(() => exactReviewPair([reviews[0], reviews[0]], input, ['borrow']), /independent/);
  assert.throws(() => exactReviewPair(reviews, Buffer.from('changed input'), ['borrow']), /changed/);
  assert.throws(() => exactReviewPair(reviews, input, ['borrow', 'believe']), /coverage/);
  reviews[1].items.push({ word: 'borrow' });
  assert.throws(() => exactReviewPair(reviews, input, ['borrow']), /coverage/);
});
test('exact reuse must keep the reviewed file path and no simultaneous duplicates', () => {
  const f = fixture();
  f.row.reuse_picture = { src: '/wrong.webp', x: 0, y: 0, columns: 1, rows: 1 };
  f.row.reuse_collision_check = { simultaneous_duplicate_groups: [] };
  assert.throws(() => acceptScene(f.row, f.semantic, f.quality, f.read, 'policy'), /reuse/);
  f.row.reuse_picture.src = '/reviewed.webp';
  f.files['apps/web/public/reviewed.webp'] = f.files['runtime.webp'];
  f.row.candidates[1].path = 'apps/web/public/reviewed.webp';
  for (const vote of [...f.semantic, ...f.quality.map(r => r.vote)]) vote.input_webp = f.row.candidates[1].path;
  assert.equal(acceptScene(f.row, f.semantic, f.quality, f.read, 'policy'), true);
  f.row.reuse_collision_check.simultaneous_duplicate_groups.push('actual choice group');
  assert.throws(() => acceptScene(f.row, f.semantic, f.quality, f.read, 'policy'), /collision/);
});
