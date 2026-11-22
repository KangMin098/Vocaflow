// scripts/source-genre/__tests__/seed.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { cardProblem, cardRow, longestRun, originKey, originRow, textProblem, urlBlock } from '../_seed.mjs'

const origin = { id: 'o1', source_url: 'https://api.pageplace.de/preview/x.pdf', public_scope: 'publisher_preview', rights_bundle: 'C' }
const card = {
  origin_id: 'o1', topic: '감정 표현의 사회화', key_terms: ['display rules', 'emotional socialization'],
  thesis_skeleton: [{ role: 'claim', kind: '통념 반박' }, { role: 'evidence', kind: '발달 연구 결과' }, { role: 'example', kind: '가정 일화' }],
  mode: 'exposition', register: 'academic', field: 'humanities', closeness: 4,
}

test('비공식 사본 주소는 막는다', () => {
  assert.equal(urlBlock('https://studylib.net/doc/1').blocked, true)
  assert.equal(urlBlock('https://books.google.com/books?id=x').blocked, false)
  assert.equal(urlBlock(null).missing, true)
  assert.equal(urlBlock('ftp://x').blocked, true)
})

test('원천 줄: 닫힌 값 · 비공식 거부 · 권리 기본 C', () => {
  const base = { title: 'The Socialization of Emotions', authors: 'Michael Lewis; Carolyn Saari', year: 2012, closeness: 4, public_scope: 'publisher_preview', url: 'https://books.google.com/books?id=x' }
  const { row } = originRow(base, 'r')
  assert.deepEqual(row.authors, ['Michael Lewis', 'Carolyn Saari'])
  assert.equal(row.rights_bundle, 'C')
  assert.match(originRow({ ...base, url: 'https://dokumen.pub/x.html' }, 'r').problem, /^unofficial_url/)
  assert.equal(originRow({ ...base, closeness: 7 }, 'r').problem, 'bad_closeness')
  assert.equal(originRow({ ...base, source_kind: 'blog' }, 'r').problem, 'bad_source_kind')
  assert.equal(originRow({ ...base, url: null, public_scope: undefined }, 'r').row.public_scope, 'none')
})

test('같은 원천 키는 저자 순서 · 부호에 흔들리지 않는다', () => {
  assert.equal(originKey('The Socialization of Emotions', 'Michael Lewis; Carolyn Saari'), originKey('the socialization  of emotions!', ['Carolyn Saari', 'M. Lewis']))
})

test('원문 꼴: 8낱말 이어짐 · 문장 둘', () => {
  assert.equal(longestRun('display rules, emotional socialization'), 2)
  assert.equal(textProblem('topic', 'children learn which feelings are acceptable to show in public', 120), 'run8_topic')
  assert.equal(textProblem('topic', 'children learn rules · shown in public settings', 120), null)
  assert.equal(textProblem('kind', 'A study. Another study.', 80), 'sentences_kind')
  assert.equal(textProblem('kind', 'x'.repeat(81), 80), 'long_kind')
})

test('카드 검사 · 행', () => {
  assert.equal(cardProblem(card, origin), null)
  assert.equal(cardProblem(card, null), 'origin_missing')
  assert.equal(cardProblem(card, { ...origin, public_scope: 'none' }), 'origin_not_public')
  assert.match(cardProblem({ ...card, source_url: 'https://pdfcoffee.com/x' }, origin), /^unofficial_url/)
  assert.equal(cardProblem({ ...card, thesis_skeleton: [{ role: 'quote', kind: 'x' }] }, origin), 'bad_skeleton_role')
  assert.equal(cardProblem({ ...card, thesis_skeleton: [{ role: 'claim', kind: 'x', text: 'y' }] }, origin), 'bad_skeleton_role')
  assert.equal(cardProblem({ ...card, key_terms: ['one two three four five six seven eight'] }, origin), 'run8_term')
  assert.equal(cardProblem({ ...card, register: 'blog' }, origin), 'bad_register')
  const row = cardRow(card, origin, 'r')
  assert.equal(row.rights_bundle, 'C')
  assert.equal(row.source_url, origin.source_url)
  assert.equal(Object.keys(row).some((k) => /text|body|quote/.test(k)), false)
})
