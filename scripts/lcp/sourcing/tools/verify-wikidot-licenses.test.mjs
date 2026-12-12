// scripts/lcp/sourcing/tools/verify-wikidot-licenses.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { recordBlockedVerification, WIKIDOT_HOLD } from './verify-wikidot-licenses.mjs'

test('약관 보류는 원 데이터·기존 사유를 보존하며 검증한 것으로 표시하지 않는다', () => {
  const row = { source: 'backrooms_wiki', source_id: 'level-1', title: 'Level 1', curation_meta: { license: 'CC BY-SA 3.0', rights_hold_reason: '추가 확인', value: { appeal: 'hook' } } }
  const next = recordBlockedVerification(row)
  assert.equal(next.title, row.title)
  assert.deepEqual(next.curation_meta.value, row.curation_meta.value)
  assert.equal(next.curation_meta.item_license_verified, false)
  assert.equal(next.curation_meta.item_license_verification.item_pages_fetched, 0)
  assert.equal(next.curation_meta.rights_hold_reason, `추가 확인 · ${WIKIDOT_HOLD}`)
  assert.equal(recordBlockedVerification(next), null)
})
