// scripts/lcp/sourcing/tools/asb-license.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { asbLicense } from './asb-license.mjs'

const back = (line) => `You are free to download, copy...\nCreative Commons: ${line}\nhttps://creativecommons.org`

test('plain Attribution → CC BY', () => {
  assert.equal(asbLicense(back('Attribution 4.0'))?.label, 'CC BY 4.0')
})

test('spaced "Non Commercial" is NC (id 2707 The smell thief)', () => {
  const lic = asbLicense(back('Attribution-Non Commercial 3.0'))
  assert.equal(lic?.label, 'CC BY-NC 3.0')
  assert.equal(lic?.url, 'https://creativecommons.org/licenses/by-nc/3.0/')
})

test('hyphenated and joined NC forms', () => {
  assert.equal(asbLicense(back('Attribution-NonCommercial 4.0'))?.label, 'CC BY-NC 4.0')
  assert.equal(asbLicense(back('Attribution-Non-Commercial 4.0'))?.label, 'CC BY-NC 4.0')
})

test('spaced Share Alike / No Derivatives', () => {
  assert.equal(asbLicense(back('Attribution-Share Alike 4.0'))?.label, 'CC BY-SA 4.0')
  assert.equal(asbLicense(back('Attribution-No Derivatives 4.0'))?.label, 'CC BY-ND 4.0')
  assert.equal(asbLicense(back('Attribution-Non Commercial-Share Alike 3.0'))?.label, 'CC BY-NC-SA 3.0')
  assert.equal(asbLicense(back('Attribution-Non Commercial-No Derivatives 3.0'))?.label, 'CC BY-NC-ND 3.0')
})

test('missing line → null', () => {
  assert.equal(asbLicense('no licence here'), null)
  assert.equal(asbLicense(null), null)
})
