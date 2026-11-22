// scripts/source-genre/__tests__/genre.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { chunkList, genrePatch, genreRowProblem, missingColumns } from '../_genre.mjs'

test('빈 열만 판정 대상', () => {
  assert.deepEqual(missingColumns({ mode: 'chart', field: null, register: null, abstraction: null }), ['field', 'register', 'abstraction'])
  assert.deepEqual(missingColumns({ mode: 'a', field: 'b', register: 'c', abstraction: 'd' }), [])
})

test('닫힌 값 · 한글 근거 검사', () => {
  const ok = { item_id: 'x', mode: 'argument', field: 'social', register: 'essay', abstraction: 'high', reason_ko: '필자가 주장한다' }
  assert.equal(genreRowProblem(ok, ['mode', 'field', 'register', 'abstraction']), null)
  assert.equal(genreRowProblem({ ...ok, mode: 'poem' }, ['mode']), 'bad_mode')
  assert.equal(genreRowProblem({ ...ok, field: '' }, ['field']), 'empty_field')
  assert.equal(genreRowProblem({ ...ok, reason_ko: 'because' }, ['mode']), 'no_korean_reason')
  // 기존 값이 있는 열은 판정이 이상해도 검사 · 반영하지 않는다
  assert.equal(genreRowProblem({ ...ok, mode: 'poem' }, ['field']), null)
})

test('patch 는 need 열만', () => {
  const row = { item_id: 'x', mode: 'argument', field: 'social', register: 'essay', abstraction: 'mid' }
  assert.deepEqual(genrePatch(row, ['field', 'abstraction']), { field: 'social', abstraction: 'mid' })
  assert.equal(genrePatch(row, []), null)
})

test('20개씩', () => {
  assert.deepEqual(chunkList(Array.from({ length: 45 }, (_, i) => i)).map((c) => c.length), [20, 20, 5])
})
