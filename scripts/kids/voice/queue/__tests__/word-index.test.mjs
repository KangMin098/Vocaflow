// scripts/kids/voice/queue/__tests__/word-index.test.mjs
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'

import { main, wordIndex, wordIndexSha } from '../word-index.mjs'

const A = 'a'.repeat(64), B = 'b'.repeat(64), C = 'c'.repeat(64), E = 'e'.repeat(64)
const ledger = {
  version: 1,
  pages: {},
  clips: {
    k1: { id: 'word/more', aliases: ['word/more@book1'], out: '/kids/media/voice-g1/word/more.wav', sha256: A, request: 'r1' },
    k2: { id: 'word/give', aliases: [], out: '/kids/media/voice-g1/word/give.wav', sha256: B, request: 'r1' },
    k3: { id: 'word/fail', aliases: [], out: '/kids/media/voice-g1/word/fail.wav', sha256: C, request: 'r1' },
    k4: { id: 'word/gone', aliases: [], out: '/kids/media/voice-g1/word/gone.wav', sha256: E, request: 'r1' },
    k5: { id: 'guide/x-open', aliases: [], out: '/kids/media/voice-g1/guide/x-open.wav', sha256: A, request: 'r1' },
  },
}
// r1 은 끝났고 word/fail 만 판정 실패
const queue = { items: [{ id: 'r1', state: 'done', history: [{ event: 'sent' }], segments: ['word/more', 'word/give', 'word/fail', 'word/gone', 'guide/x-open'].map((id) => ({ id })), verdicts: [{ id: 'word/fail', pass: false }] }] }
const disk = { '/kids/media/voice-g1/word/more.wav': A, '/kids/media/voice-g1/word/give.wav': 'f'.repeat(64), '/kids/media/voice-g1/word/fail.wav': C }

test('통과 · 파일 sha 같음만 넣고 나머지는 까닭을 남긴다', () => {
  const { index, skipped } = wordIndex(ledger, queue, { fileSha: (out) => disk[out] ?? null })
  assert.deepEqual(index.word, { 'word/more': '/kids/media/voice-g1/word/more.wav', 'word/more@book1': '/kids/media/voice-g1/word/more.wav' })
  assert.deepEqual(index.sha256, { 'word/more': A, 'word/more@book1': A })
  assert.deepEqual(skipped, [{ id: 'word/fail', why: 'not_passed' }, { id: 'word/give', why: 'sha_mismatch' }, { id: 'word/gone', why: 'file_missing' }])
  assert.equal(index.revision, 'voice-g1')
})

test('같은 입력은 같은 sha(재실행 안전) · 내용이 바뀌면 sha 가 바뀐다', () => {
  const a = wordIndex(ledger, queue, { fileSha: (out) => disk[out] ?? null })
  const b = wordIndex(ledger, queue, { fileSha: (out) => disk[out] ?? null })
  assert.equal(a.sha, b.sha)
  assert.equal(a.sha, wordIndexSha(a.index))
  const c = wordIndex(ledger, queue, { fileSha: (out) => (out.endsWith('give.wav') ? B : disk[out] ?? null) })
  assert.notEqual(a.sha, c.sha)
})

test('쓰기는 승인 환경 · 같은 sha 일 때만', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'word-index-'))
  const pub = path.join(dir, 'public')
  fs.mkdirSync(path.join(pub, 'kids/media/voice-g1/word'), { recursive: true })
  fs.writeFileSync(path.join(pub, 'kids/media/voice-g1/word/more.wav'), 'more-bytes')
  const moreSha = createHash('sha256').update('more-bytes').digest('hex')
  const l = { version: 1, pages: {}, clips: { k1: { id: 'word/more', aliases: [], out: '/kids/media/voice-g1/word/more.wav', sha256: moreSha, request: 'r1' } } }
  const q = { items: [{ id: 'r1', state: 'done', history: [{ event: 'sent' }], segments: [{ id: 'word/more' }], verdicts: [] }] }
  fs.writeFileSync(path.join(dir, 'ledger.json'), JSON.stringify(l))
  fs.writeFileSync(path.join(dir, 'queue.json'), JSON.stringify(q))
  const out = path.join(dir, 'voice-g1-words.json')
  const args = ['--ledger', path.join(dir, 'ledger.json'), '--queue', path.join(dir, 'queue.json'), '--public', pub, '--out', out]
  const log = () => {}
  const dry = main(args, { env: {}, log })
  assert.equal(dry.wrote, false)
  assert.equal(fs.existsSync(out), false)
  assert.throws(() => main([...args, '--commit', '--confirm-sha', dry.sha], { env: {}, log }), /VOICE_PUBLISH_APPROVED/)
  assert.throws(() => main([...args, '--commit', '--confirm-sha', 'x'], { env: { VOICE_PUBLISH_APPROVED: '1' }, log }), /sha/)
  const done = main([...args, '--commit', '--confirm-sha', dry.sha], { env: { VOICE_PUBLISH_APPROVED: '1' }, log })
  assert.equal(done.wrote, true)
  assert.deepEqual(JSON.parse(fs.readFileSync(out, 'utf8')).word, { 'word/more': '/kids/media/voice-g1/word/more.wav' })
  const again = main([...args, '--commit', '--confirm-sha', dry.sha], { env: { VOICE_PUBLISH_APPROVED: '1' }, log })
  assert.equal(again.wrote, false)
  fs.rmSync(dir, { recursive: true, force: true })
})
