// scripts/lcp/sourcing/tools/hathitrust-policy.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { hathitrustRightsMeta } from './hathitrust-policy.mjs'

test('미국 발행 판만으로 본국·저자 국적을 확정하지 않는다', () => {
  const meta = hathitrustRightsMeta({ place: 'nyu', rights: ['pd'], reasons: ['ren'] })
  assert.equal(meta.publication_country, 'US')
  assert.equal(meta.origin_country, null)
  assert.equal(meta.author_nationality, null)
  assert.match(meta.rights_hold_reason, /최초 미국 발행 미확인/)
  assert.equal(meta.us_not_renewed, true)
})

test('cdpp·ncn·일반 검토를 갱신 누락이라고 바꾸지 않는다', () => {
  for (const reason of ['cdpp', 'ncn', 'crms', 'unp', 'ipma']) {
    assert.equal(hathitrustRightsMeta({ place: 'xxk', rights: ['pdus'], reasons: [reason] }).us_not_renewed, false)
  }
  assert.equal(hathitrustRightsMeta({ place: 'xxu', rights: ['ic'], reasons: ['ren'] }).us_not_renewed, false)
})
