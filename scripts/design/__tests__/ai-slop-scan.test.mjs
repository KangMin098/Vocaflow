// scripts/design/__tests__/ai-slop-scan.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scanText, isUiFile } from '../ai-slop-scan.mjs'

const ids = (src, f = 'x.tsx') => scanText(src, f).map((x) => x.rule)

test('gradient text and AI gradient are flagged', () => {
  assert.ok(ids('<h1 className="bg-gradient-to-r from-purple-500 to-pink-500 bg-clip-text text-transparent">').includes('gradient-text'))
  assert.ok(ids('<div className="bg-gradient-to-r from-indigo-500 to-purple-600">').includes('ai-gradient'))
})

test('emoji, hype copy, default palette, hex class', () => {
  assert.ok(ids('<p>✨ 시작해요</p>').includes('emoji-ui'))
  assert.ok(ids('<p>Unlock your potential</p>').includes('hype-copy'))
  assert.ok(ids('<span className="text-indigo-600">').includes('default-palette'))
  assert.ok(ids('<span className="bg-[#7c3aed]">').includes('hex-in-class'))
})

test('token-based code passes clean', () => {
  assert.deepEqual(ids('<div className="bg-[var(--bg2)] text-[var(--t1)] font-[600] rounded-[var(--r-xl)]">읽기</div>'), [])
})

test('ai-slop-ok comment suppresses the line', () => {
  assert.deepEqual(ids('<Loader className="animate-spin" /> {/* ai-slop-ok: 실제 로딩 표시 */}'), [])
})

test('comments are not scanned for line rules', () => {
  assert.deepEqual(ids('// 예전엔 ✨ 와 from-purple-500 to-pink-500 을 썼다'), [])
})

test('file rule: thin + black weights together', () => {
  assert.ok(ids('<b className="font-[300]">a</b><b className="font-[800]">b</b>').includes('weight-extremes'))
  assert.ok(!ids('<b className="font-[600]">a</b><b className="font-[700]">b</b>').includes('weight-extremes'))
})

test('isUiFile scope', () => {
  assert.ok(isUiFile('apps/web/src/app/page.tsx'))
  assert.ok(isUiFile('D:\\w\\apps\\web\\src\\components\\x.css'))
  assert.ok(!isUiFile('apps/web/src/app/admin/x.tsx'))
  assert.ok(!isUiFile('apps/web/src/components/__tests__/x.test.tsx'))
  assert.ok(!isUiFile('scripts/x.mjs'))
})
