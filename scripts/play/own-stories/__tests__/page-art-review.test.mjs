// scripts/play/own-stories/__tests__/page-art-review.test.mjs
// 쪽 그림 바꾸기 판정 결속 — 판정 쪽 sha256 이 manifest 쪽 sha 와 다르면 판정 없음 · --require-sha 면 sha 없는 쪽도 판정 없음 · 옛 회차(sha 없음)는 기본값 그대로.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { storyReviewProblems } from '../page-art-review.mjs'

const art = [{ page: 1, webp_sha256: 'a'.repeat(64) }, { page: 2, webp_sha256: 'b'.repeat(64) }]
const pg = (page, extra = {}) => ({ page, match: true, extra: false, kid_ok: true, verdict: 'pass', why: '봄', ...extra })
const story = (pages, extra = {}) => ({ id: 's', question_ok: true, consistent: true, pages, ...extra })

test('옛 회차: sha 없는 판정은 기본값에서 그대로 통과', () => {
  assert.deepEqual(storyReviewProblems('codex', story([pg(1), pg(2)]), art), [])
})

test('sha 가 manifest 와 같으면 통과 · 다르면 그 쪽은 판정 없음', () => {
  assert.deepEqual(storyReviewProblems('codex', story([pg(1, { sha256: 'a'.repeat(64) }), pg(2, { sha256: 'b'.repeat(64) })]), art, { requireSha: true }), [])
  const r = storyReviewProblems('claude', story([pg(1, { sha256: 'a'.repeat(64) }), pg(2, { sha256: 'c'.repeat(64) })]), art)
  assert.equal(r.length, 1)
  assert.match(r[0], /^claude p2 판정 sha 다름/)
})

test('--require-sha: sha 없는 쪽은 pass 라도 판정 없음', () => {
  const r = storyReviewProblems('codex', story([pg(1, { sha256: 'a'.repeat(64) }), pg(2)]), art, { requireSha: true })
  assert.deepEqual(r, ['codex p2 판정에 sha 없음(--require-sha)'])
})

test('fail·없는 쪽·question_ok·consistent·편 없음은 전과 같은 까닭', () => {
  assert.deepEqual(storyReviewProblems('codex', undefined, art), ['codex 판정 없음'])
  assert.deepEqual(storyReviewProblems('codex', story([pg(1, { verdict: 'fail', why: '색 다름' })]), art), ['codex p1 fail: 색 다름', 'codex p2 없음: '])
  assert.deepEqual(storyReviewProblems('codex', story([pg(1), pg(2, { extra: true, why: 'x' })], { question_ok: false, consistent: false, why: 'q' }), art),
    ['codex question_ok 아님: q', 'codex consistent 아님: q', 'codex p2 fail: x'])
})
