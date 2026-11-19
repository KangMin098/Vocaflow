// scripts/textbook/__tests__/family.test.mjs — 글 가족의 뿌리(S50 · F 의 A-F1: 고친 글과 원래 글이 서로 다른 열린 권에 실림)
import assert from 'node:assert/strict'
import test from 'node:test'

import { rootOf } from '../_family.mjs'

// 2026-11-19 실제 꼴: 고친 글(fix-…) 행은 adapted_from_id 로 원래 글을, 재조합 글의 고친 행은 재조합 글을 가리킨다
const parent = new Map([
  ['fix-7da3f766', 'orig-6bb80b70'],
  ['orig-6bb80b70', null],
  ['fix-0fcb108e', 'composed-0e1d3377'],
  ['composed-0e1d3377', null],
  ['ins-1', 'fix-7da3f766'], // 넣기 다듬기 글이 고친 글을 다시 다듬은 경우 — 두 걸음
])

test('고친 글 · 원래 글은 같은 뿌리 — 같은 글로 센다', () => {
  assert.equal(rootOf(parent, 'fix-7da3f766'), 'orig-6bb80b70')
  assert.equal(rootOf(parent, 'orig-6bb80b70'), 'orig-6bb80b70')
  assert.equal(rootOf(parent, 'fix-0fcb108e'), 'composed-0e1d3377')
})

test('여러 걸음도 끝까지 따라간다 · 모르는 글은 자기 자신', () => {
  assert.equal(rootOf(parent, 'ins-1'), 'orig-6bb80b70')
  assert.equal(rootOf(parent, 'unknown'), 'unknown')
})

test('고리가 있어도 멈춘다', () => {
  const loop = new Map([['a', 'b'], ['b', 'a']])
  assert.ok(['a', 'b'].includes(rootOf(loop, 'a')))
  assert.equal(rootOf(new Map([['s', 's']]), 's'), 's')
})
