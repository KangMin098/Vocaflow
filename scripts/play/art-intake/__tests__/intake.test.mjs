// scripts/play/art-intake/__tests__/intake.test.mjs
// 그림 받기 규칙(16차): 커밋 안 바이트만 · sha 대조 · 같은 sha Codex 다시 판정 안 함 · 둘 다 pass 만 받음.
import test from 'node:test'
import assert from 'node:assert/strict'
import { codexAllowed, mergeVerdicts, pageEntries, parseWordsTable, recordCodex, resolveCommit, sha256, wordsIsl3Entries } from '../intake.mjs'

const C = 'a'.repeat(40)
/** 가짜 git: show <commit>:<path> 만 파일 표에서, 없으면 throw. rev-parse 는 C. */
function fakeRun(files) {
  return (_repo, args) => {
    if (args[0] === 'rev-parse') return Buffer.from(C + '\n')
    if (args[0] === 'show') {
      const [commit, p] = args[1].split(/:(.*)/s)
      if (commit !== C || !(p in files)) throw new Error('not in commit')
      return Buffer.from(files[p])
    }
    throw new Error('unexpected')
  }
}

test('커밋 해시 모양이 아니면 거절', () => {
  assert.throws(() => resolveCommit('r', 'main', fakeRun({})), /커밋 해시가 아니다/)
  assert.equal(resolveCommit('r', 'abcdef1', fakeRun({})), C)
})

test('같은 sha 는 Codex 판정을 다시 적지 않는다', () => {
  const led = { version: 1, shas: {} }
  assert.equal(codexAllowed(led, 's1'), true)
  assert.equal(recordCodex(led, 's1', { commit: C, verdict: 'pass' }), true)
  assert.equal(codexAllowed(led, 's1'), false)
  assert.equal(recordCodex(led, 's1', { commit: 'b', verdict: 'fail' }), false)
  assert.equal(led.shas.s1.codex.verdict, 'pass')
})

test('장면 표는 실행하지 않고 읽는다(작은따옴표 이스케이프 포함)', () => {
  const t = parseWordsTable("export const WORDS = [\n  ['ship', 1, 1, 2, 9, 'one big red ship'],\n  ['home', 9, 2, 2, 41, 'a house\\'s red roof'],\n]")
  assert.deepEqual(Object.keys(t), ['ship', 'home'])
  assert.equal(t.home.scene, "a house's red roof")
  assert.equal(t.ship.i, 9)
})

test('words-isl3: sha 가 다르거나 커밋에 없는 그림은 거절, 시트 검사 실패면 codex fail', () => {
  const pic = 'apps/web/public/kids/papercut/phonics-island/pics'
  const files = {
    'art-src/game/words-isl3/record.json': JSON.stringify({ words: {
      ship: { pic_sha256: sha256(Buffer.from('SHIP')), judge: 'art-src/game/judge/j1.json', from: 'x.png' },
      kick: { pic_sha256: 'f'.repeat(64), judge: 'art-src/game/judge/j1.json', from: 'x.png' },
      oil: { pic_sha256: sha256(Buffer.from('OIL')), judge: 'art-src/game/judge/j2.json', from: 'y.png' },
      sing: { pic_sha256: sha256(Buffer.from('SING')), judge: 'art-src/game/judge/j1.json', from: 'x.png' },
    } }),
    'art-src/game/words-isl3/prompts.mjs': "['ship', 1, 1, 2, 9, 'ship scene'],\n['kick', 3, 3, 3, 47, 'kick scene'],\n['oil', 15, 3, 1, 1, 'oil scene'],",
    [`${pic}/ship.webp`]: 'SHIP', [`${pic}/kick.webp`]: 'KICK', [`${pic}/oil.webp`]: 'OIL',
    'art-src/game/judge/j1.json': JSON.stringify({ cells: [{ word: 'ship', pass: true, note: 'ok' }, { word: 'kick', pass: true }], checks: { style: true, grid: true, 'no-text': true } }),
    'art-src/game/judge/j2.json': JSON.stringify({ cells: [{ word: 'oil', pass: true }], checks: { style: true, grid: false, 'no-text': true } }),
  }
  const r = wordsIsl3Entries({ repo: 'r', commit: C, run: fakeRun(files) })
  assert.deepEqual(r.entries.map((e) => [e.id, e.codex.verdict]), [['ship', 'pass'], ['oil', 'fail']])
  assert.deepEqual(r.rejected.map((x) => [x.id, x.why]), [['kick', 'sha_mismatch'], ['sing', 'image_not_in_commit']])
  assert.deepEqual(r.entries[0].must_show, ['ship scene'])
})

test('page 형식: sha·보여야 할 것 없으면 거절', () => {
  const files = {
    'j/a.json': JSON.stringify({ id: 'a', image: 'p/a.webp', sha256: sha256(Buffer.from('A')), must_show: ['red cup'], items: { match: true }, verdict: 'pass' }),
    'j/b.json': JSON.stringify({ id: 'b', image: 'p/b.webp', must_show: ['x'], verdict: 'pass' }),
    'j/c.json': JSON.stringify({ id: 'c', image: 'p/a.webp', sha256: sha256(Buffer.from('A')), verdict: 'pass' }),
    'p/a.webp': 'A',
  }
  const r = pageEntries({ repo: 'r', commit: C, judges: ['j/a.json', 'j/b.json', 'j/c.json', 'j/d.json'], run: fakeRun(files) })
  assert.deepEqual(r.entries.map((e) => e.id), ['a'])
  assert.deepEqual(r.rejected.map((x) => x.why), ['no_sha256', 'no_must_show', 'judge_not_in_commit'])
})

test('merge: 둘 다 pass 만 받음, sha 다른 Claude 판정은 무효', () => {
  const packet = { entries: [
    { id: 'a', sha256: 's1', codex: { verdict: 'pass', note: '' } },
    { id: 'b', sha256: 's2', codex: { verdict: 'pass', note: '' } },
    { id: 'c', sha256: 's3', codex: { verdict: 'fail', note: '' } },
    { id: 'd', sha256: 's4', codex: { verdict: 'pass', note: '' } },
  ] }
  const m = mergeVerdicts(packet, { results: [{ id: 'a', sha256: 's1', verdict: 'pass' }, { id: 'b', sha256: 's2', verdict: 'fail' }, { id: 'c', sha256: 's3', verdict: 'fail' }, { id: 'd', sha256: 'zz', verdict: 'pass' }] })
  assert.deepEqual(m.accepted, ['a'])
  assert.deepEqual(m.held, ['b', 'c', 'd'])
  assert.equal(m.agree, 2)
})
