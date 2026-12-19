// scripts/kids/voice/queue/__tests__/page-words.test.mjs
// page_words 낱말 규칙: 둥근 아포스트로피(’)에서 낱말을 쪼개 한 글자 조각(s·t·m)을 만들지 않는다(review-s1b 2026-12-19).
import test from 'node:test'
import assert from 'node:assert/strict'

import { nextElementsV2, pageWords } from '../publish.mjs'

test('둥근 아포스트로피 축약형은 한 낱말(곧은 \' 로)', () => {
  assert.deepEqual(pageWords('It’s late. I don’t know. I’m here, we can’t go.'), ['it\'s', 'late', 'i', 'don\'t', 'know', 'i\'m', 'here', 'we', 'can\'t', 'go'])
  assert.deepEqual(pageWords('They’ll say you’re right, we’ve won and she’d go.'), ['they\'ll', 'say', 'you\'re', 'right', 'we\'ve', 'won', 'and', 'she\'d', 'go'])
  assert.deepEqual(pageWords('At six o’clock, Mum’s cat ran.'), ['at', 'six', 'o\'clock', 'mum\'s', 'cat', 'ran'])
})

test('곧은 \' 책은 예전 규칙과 같은 결과(이미 낸 낱말 목록 불변)', () => {
  const old = (text) => [...new Set(text.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [])]
  for (const t of ["Let's have an inside day!", "It's raining. Don't go out, I'm tired.", 'Bed-time stories for you and me.']) assert.deepEqual(pageWords(t), old(t))
})

test('따옴표로 쓰인 ‘ ’ 는 낱말에 붙지 않는다 · 한 글자 조각 없음', () => {
  const w = pageWords('‘Hello,’ said Mother. ‘Isn’t it lovely?’ The dogs’ bones.')
  assert.deepEqual(w, ['hello', 'said', 'mother', 'isn\'t', 'it', 'lovely', 'the', 'dogs', 'bones'])
  assert.ok(!w.some((x) => x.length === 1))
})

test('글에 낱자로 적힌 철자 말놀이는 그대로 남긴다(의도된 나열)', () => {
  assert.deepEqual(pageWords('Annoying mosquito o, n, l, y.'), ['annoying', 'mosquito', 'o', 'n', 'l', 'y'])
})

test('빈 값·숫자만 있는 쪽은 빈 목록', () => {
  assert.deepEqual(pageWords(''), [])
  assert.deepEqual(pageWords('1 2 3'), [])
  assert.deepEqual(pageWords(undefined), [])
})

test('nextElementsV2 는 새 쪽 낱말을 고친 규칙으로 만든다(이전 낱말 목록은 지킨다)', () => {
  const direction = { schema: 'vocaflow/play-narration@2', book_id: 'B', title: 'T', island: 1, bundle_revision: 1, sentences: [
    { id: 'p01s1', page: 1, text: 'It’s my hat.', speaker: 'narrator' },
    { id: 'p02s1', page: 2, text: 'Don’t run!', speaker: 'narrator' },
  ] }
  const elements = { page_words: [{ page: 2, text: 'Don’t run!', words: ['keep'] }] }
  const out = nextElementsV2(elements, direction, new Map())
  assert.deepEqual(out.page_words, [{ page: 1, text: 'It’s my hat.', words: ['it\'s', 'my', 'hat'] }, { page: 2, text: 'Don’t run!', words: ['keep'] }])
})
