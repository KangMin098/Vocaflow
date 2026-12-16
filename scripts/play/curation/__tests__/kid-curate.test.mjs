// scripts/play/curation/__tests__/kid-curate.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { altPages, bookPages } from '../kid-curate.mjs'

test('alt 에 글이 있으면 그림 순서대로 alt 를 쓴다', () => {
  const ill = [{ idx: 1, alt: 'two' }, { idx: 0, alt: 'one' }]
  assert.deepEqual(bookPages(ill, ['ignored body']), ['one', 'two'])
})

test('alt 가 모두 비면 저장 본문을 빈 줄 기준 문단으로 쓴다(옛 GDL EPUB)', () => {
  const ill = [{ idx: 0, alt: null }, { idx: 1 }]
  assert.deepEqual(bookPages(ill, ['Once upon a time.\n\nThe Hare ran.', 'The end.']), ['Once upon a time.', 'The Hare ran.', 'The end.'])
})

test('글 없는 책(본문 없음)은 빈 alt 그대로', () => {
  assert.deepEqual(bookPages([{ idx: 0, alt: '' }], undefined), [''])
  assert.deepEqual(altPages(undefined), [])
})
