// scripts/play-world-b/blend/intake.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { pins, frameEvidence, reviewedCell } from './intake.mjs'
import { compareWindow } from './measure.mjs'
import { resolvePicture } from './scope.mjs'
import { snapshot, wav, withCellReceipt, inspect, media } from './audit.mjs'

test('release evidence outside apps/web is visible in the pinned app commit', () => {
  const repo = snapshot('../Vocaflow-play-integration', '922441f6103d21e7f525372c951828a9192663c2')
  const data = repo.data('scripts/kids/phonics-island/phonics-island-release.bundle.json')
  assert.equal(data.courses.find((c) => c.id === 'i3-l11-u4-day-3').activities[0].target.word, 'sing')
})
test('sheet, bare pass, adjacent frame, missing second verdict and mismatched cell are insufficient', () => {
  const picture = { src: '/kids/media/test/sheet.webp', x: 1, y: 0, columns: 4, rows: 4 }
  const card = {
    word: 'ring',
    ko: '반지',
    original: { picture },
    display: { picture, hash: '1'.repeat(64), cellHash: '2'.repeat(64), ink: true },
  }
  const frame = frameEvidence(card)
  const decision = {
    ...frame,
    scope: 'cell',
    quality: 'R41',
    meaning: 'PASS',
    rights: 'PLAY',
    face: 'NONE',
    judgments: ['sol.json', 'terra.json'],
  }
  const records = new Map()
  const repo = { read: (path) => records.get(path) }
  const base = 'scripts/play/reviews/blend/ring'
  const set = (suffix, value) => records.set(base + suffix, Buffer.from(JSON.stringify(value)))
  const judge = (name) => set('/' + name + '.json', { ...frame, judge: name, verdict: 'PASS', standard: 'R41' })
  set('.picture.json', decision)
  judge('sol')
  assert.equal(reviewedCell(repo, card), false)
  judge('terra')
  assert.equal(reviewedCell(repo, card), true)
  for (const bad of [
    true,
    { approved: true },
    { ...decision, scope: 'sheet' },
    { ...decision, cellSha256: '0'.repeat(64) },
    { ...decision, frame: { ...picture, x: 2 } },
    { ...decision, ko: '다른 뜻' },
  ]) {
    set('.picture.json', bad)
    assert.equal(reviewedCell(repo, card), false)
  }
})
test('word-only M6 accounting fixture separates silence, replay, failure, boundary and condition changes', () => {
  const file = { src: 'fixture', sha256: 'fixture' }
  const row = { course: 'test', revision: '1', activity: 'a', audio: { ring: file } }
  const clip = { word: 'ring', ...file, start: 100, end: 600, outcome: 'ended', replay: false }
  const baseline = {
    ...row,
    kind: 'listen-pick',
    mode: 'live',
    duration: 300000,
    condition: 'test',
    events: [clip],
    hidden: false,
  }
  const game = {
    ...baseline,
    kind: 'meaning',
    events: [
      clip,
      { ...clip, start: 601, end: 801, replay: true },
      { ...clip, start: 900, end: 1000, outcome: 'interrupted' },
      { ...clip, start: 1500, end: 1700, outcome: 'muted' },
      { ...clip, start: 299950, end: 300100 },
    ],
  }
  assert.deepEqual(compareWindow(row, game, baseline).game, {
    words: 2,
    replays: 1,
    interrupted: 3,
    spokenMs: 850,
    silentMs: 299150,
  })
  for (const bad of [
    { mode: 'fixture' },
    { hidden: true },
    { duration: 299999 },
    { revision: '2' },
    { condition: 'other' },
    { events: [clip, clip] },
    { events: [{ ...clip, sha256: 'bad' }] },
  ])
    assert.equal(compareWindow(row, { ...game, ...bad }, baseline).status, 'unmeasured')
  assert.equal(compareWindow(null, game, baseline).status, 'unmeasured')
})

test('silent PCM and constant offset cannot open the hearing step', () => {
  const b = Buffer.alloc(52)
  b.write('RIFF')
  b.writeUInt32LE(44, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(16000, 24)
  b.writeUInt32LE(32000, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(8, 40)
  assert.equal(wav(b), false)
  b.fill(25, 44)
  assert.equal(wav(b), false)
  b[50] = 1
  assert.equal(wav(b), true)
})

test('R43: bind both original cells and reviewed RGBA to exact bytes and both independent judgments', async () => {
  const repo = snapshot('../Vocaflow-play-papercut', pins.art)
  const raw = repo.data('apps/web/src/lib/play-content/reviewed-phonics-pictures-r43.generated.json')
  for (const word of ['sing', 'hike']) {
    const b = raw.find((x) => x.word === word)
    const proof = repo.data('scripts/play/reviews/blend/' + word + '.picture.json')
    const w = { word, ko: proof.ko, picture: b.original }
    const resolve = (receipt, binding = b) => resolvePicture(w, [withCellReceipt(binding, receipt)])
    const entry = resolve(proof)
    assert.equal(entry.expected, proof.sheetSha256)
    const bytes = repo.read(media(entry.picture.src))
    const display = await inspect(bytes, entry.picture, entry.expected)
    const card = { ...w, original: { picture: b.original }, display }
    assert.equal(display.cellHash, proof.cellSha256)
    assert.equal(reviewedCell(repo, card), true)
    for (const change of [
      { original: { ...b.original, x: 9 } },
      { ko: '다른 뜻' },
      { word: 'wrong' },
      { file: 'other.webp' },
      { frame: { ...b.picture, x: 2 } },
      { sheetSha256: null },
      { cellSha256: null },
    ])
      assert.equal(resolve({ ...proof, ...change }), null)
    assert.equal(resolve(null), null)
    assert.equal(resolve(proof, { ...b, source_sha256: '0'.repeat(64) }), null)
    assert.equal(
      (await inspect(Buffer.concat([bytes, Buffer.of(0)]), entry.picture, entry.expected)).error,
      'image-hash'
    )
    for (const who of ['sol', 'terra']) {
      const missing = { read: (path) => (path.endsWith('/' + who + '.json') ? null : repo.read(path)) }
      assert.equal(reviewedCell(missing, card), false)
    }
    assert.equal(reviewedCell(repo, { ...card, display: { ...display, cellHash: '0'.repeat(64) } }), false)
  }
})
