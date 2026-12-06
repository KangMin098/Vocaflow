// scripts/lcp/sourcing/catalog/enrich.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { pendingDrainIds, writeBatch } from './enrich.mjs'

test('판단 보류·잘못된 출력은 다음 export에서 다시 내고 아직 채우는 청크는 중복 내지 않는다', () => {
  const input = [{ id: 'ready' }, { id: 'omitted' }, { id: 'invalid' }, { id: 'not-work' }]
  assert.deepEqual(pendingDrainIds(input, null), input.map((it) => it.id))
  assert.deepEqual(pendingDrainIds(input, [
    { id: 'ready', appeal: '작은 선택이 공동체를 바꿀 수 있는지 질문을 따라가 본다.', audience_fit: { child: 0.2, teen: 0.8, adult: 0.7 }, cautions: [] },
    { id: 'invalid', appeal: '' },
    { id: 'not-work', not_a_work: true, why: '후원 안내' },
  ]), ['ready', 'not-work'])
})

function clientFor(rows) {
  const batches = []
  return {
    batches,
    from(table) {
      assert.equal(table, 'library_seed_catalog')
      return {
        select() { return { in: async (_key, ids) => ({ data: rows.filter((r) => ids.includes(r.id)), error: null }) } },
        async upsert(part) { batches.push(part); return { error: null } },
      }
    },
  }
}

test('대량 가치 드레인은 배치로 쓰며 최신 형제 키·필수 열·보유 상태를 보존한다', async () => {
  const rows = Array.from({ length: 201 }, (_, i) => ({ id: String(i), source: 'gutenberg', source_id: String(i), title: 'Book', language: 'en', imported_to_books: true, dedup_key: 'generated', curation_meta: { rights: { verdict: 'hold' }, work: { primary: true }, value: { appeal: 'old' } } }))
  const client = clientFor(rows)
  const updates = rows.map((r) => ({ id: r.id, meta: { rights: { verdict: 'stale' }, value: { appeal: 'new' } } }))
  assert.equal(await writeBatch(client, updates), 201)
  assert.deepEqual(client.batches.map((b) => b.length), [100, 100, 1])
  const written = client.batches[0][0]
  assert.equal(written.dedup_key, undefined)
  assert.equal(written.language, 'en')
  assert.equal(written.imported_to_books, true)
  assert.deepEqual(written.curation_meta, { rights: { verdict: 'hold' }, work: { primary: true }, value: { appeal: 'new' } })
})

test('OpenLibrary 보강은 value·rights를 보존하고 조회되지 않은 id는 쓰지 않는다', async () => {
  const row = { id: '1', curation_meta: { value: { appeal: 'preserved' }, rights: { verdict: 'pass' } } }
  const client = clientFor([row])
  await writeBatch(client, [{ id: '1', meta: { openlibrary: { work: '/works/1' } } }], 'openlibrary')
  assert.deepEqual(client.batches[0][0].curation_meta, { ...row.curation_meta, openlibrary: { work: '/works/1' } })
  await assert.rejects(writeBatch(client, [{ id: 'missing', meta: { value: {} } }]), /행 수 불일치/)
  assert.equal(client.batches.length, 1)
})
