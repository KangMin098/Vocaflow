// scripts/play-world/story-film/revoice.test.mjs — node --test
import assert from 'node:assert/strict'
import test from 'node:test'
import { fromMap, pieces, plainText, talkOf, verdict } from './revoice.mjs'
test('말하는 구간: 빈 소리를 뺀 나머지', () => { assert.deepEqual(talkOf('silence_start: 0\nsilence_end: 0.75 | x\nsilence_start: 1.66\nsilence_end: 2.18\nsilence_start: 3.3', 3.5), [[0.75, 1.66], [2.18, 3.3]]); assert.deepEqual(talkOf('', 2), [[0, 2]]); assert.deepEqual(talkOf('silence_start: 1\nsilence_end: 1.4', 2), [[0, 1], [1.4, 2]]) })
test('표에서 토막 찾기: 두 문장이 한 클립이면 그것부터, 없으면 null', () => { const m = new Map(['I see a cat.', 'Hop, frog, hop! Can you hop?', 'Look!'].map(t => [plainText(t), t])); assert.deepEqual(pieces('I see a cat. Look!'), ['I see a cat.', 'Look!']); assert.deepEqual(fromMap('Look! Hop, frog, hop! Can you hop?', m), ['Look!', 'Hop, frog, hop! Can you hop?']); assert.equal(fromMap('I see a dog. Look!', m), null) })
test('0.25초 안이고 장면에 들어가면 소리만', () => { const s = [{ speechStartMs: 1000, speechEndMs: 3000, sceneEndMs: 3260 }]; assert.equal(verdict(s, [2.1]), '소리만'); assert.equal(verdict(s, [2.4]), '다시 굽기'); assert.equal(verdict(s, [1.5]), '다시 굽기') })
