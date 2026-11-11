// scripts/dict/__tests__/w0906-fill-gates.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { gateCollocations, gateSynonyms, gateNote, gateIpa } from '../w0906-fill-gates.mjs'

test('borrowed English words retain accents in real phrases', () => {
  assert.deepEqual(gateCollocations(['a dry rosé', 'sparkling rosé'], 'rosé'), ['a dry rosé', 'sparkling rosé'])
  assert.deepEqual(gateCollocations(['a colourful piñata', 'break the piñata'], 'piñata'), ['a colourful piñata', 'break the piñata'])
  assert.deepEqual(gateCollocations(['play pétanque', 'a pétanque tournament'], 'pétanque'), ['play pétanque', 'a pétanque tournament'])
})

test('canonically equivalent accents normalize and deduplicate', () => {
  assert.equal(gateCollocations(['dry rose\u0301', 'dry rosé'], 'rosé'), null)
  assert.deepEqual(gateCollocations(['dry rose\u0301', 'sparkling rosé'], 'rose\u0301'), ['dry rosé', 'sparkling rosé'])
})

test('collocations still require enough distinct phrases and a headword', () => {
  assert.equal(gateCollocations(['piñata', 'a birthday party', 'piñata!'], 'piñata'), null)
  assert.equal(gateCollocations(['rosé wine', 'ROSÉ WINE'], 'rosé'), null)
  assert.equal(gateCollocations(['play pétanque', 'pétanque 대회'], 'pétanque'), null)
  assert.deepEqual(gateCollocations(['make decisions', 'an informed decision'], 'decision'), ['make decisions', 'an informed decision'])
})

test('synonyms allow Latin accents without accepting markup or non-Latin text', () => {
  assert.deepEqual(gateSynonyms(['café', 'coffeehouse'], 'coffee shop'), ['café', 'coffeehouse'])
  assert.equal(gateSynonyms(['coffee shop', 'COFFEE SHOP', '<café>', '카페'], 'coffee shop'), null)
})

test('notes reject missing Korean, damaged Unicode and definitions repeated alone', () => {
  assert.equal(gateNote('???? ?????? ??????', '뜻'), null)
  assert.equal(gateNote('문법 설명에 손상된 글자 \uFFFD 가 들어 있다.', '뜻'), null)
  assert.equal(gateNote('원칙을 따르는 성격이라는 뜻이다.', '원칙을 따르는 성격'), null)
  const note = '접두사 in-이 부정을 나타내므로 뒤의 형용사와 함께 읽는다.'
  assert.equal(gateNote(note, '효과 없는'), note)
})

test('IPA rejects partial encoding damage even when valid IPA symbols remain', () => {
  assert.equal(gateIpa('?ˈfle?və'), null)
  assert.equal(gateIpa('ˈfle\uFFFDvə'), null)
  assert.equal(gateIpa('발음 ˈfleɪvə'), null)
  assert.equal(gateIpa('fleiva1'), null)
  assert.equal(gateIpa('/ˈfleɪvə/'), 'ˈfleɪvə')
  assert.equal(gateIpa('[ˈfleɪvə]'), 'ˈfleɪvə')
})
