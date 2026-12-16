// scripts/lcp/storyweaver-retry.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyAttempt, shouldStop } from './storyweaver-retry.mjs'

test('성공은 계속', () => {
  assert.equal(classifyAttempt(0, 'anything 429'), 'ok')
  assert.equal(shouldStop('ok'), false)
})
test('429 는 즉시 멈춤', () => {
  for (const t of ['StoryWeaver 429: Too Many Requests', 'HTTP 429', 'rate limit exceeded']) {
    assert.equal(classifyAttempt(1, t), 'rate_limited')
    assert.equal(shouldStop(classifyAttempt(1, t)), true)
  }
})
test('5xx·접속 실패는 멈춤', () => {
  for (const t of ['StoryWeaver 503: down', 'HTTP 502', 'StoryWeaver fetch failed (fetch blocked + curl fallback): Unexpected token \'<\'']) {
    assert.equal(classifyAttempt(1, t), 'server_error')
    assert.equal(shouldStop('server_error'), true)
  }
})
test('책 고유 오류는 건너뛰고 계속', () => {
  const t = 'StoryWeaver: 도서로 적재할 수 없는 라이선스(CC BY-NC) — 검수 필요\n[segment] words=512'
  assert.equal(classifyAttempt(1, t), 'book_error')
  assert.equal(shouldStop('book_error'), false)
})
