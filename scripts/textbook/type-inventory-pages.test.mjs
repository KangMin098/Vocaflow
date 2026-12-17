import assert from 'node:assert/strict'
import { test } from 'node:test'
import { articleItemPages } from './type-inventory-pages.mjs'

const rows = Array.from({length: 1001}, (_, i) => ({
  id: '00000000-0000-0000-0000-' + String(i + 1).padStart(12, '0'),
  ref_id: 'same-article', type: 'topic',
}))

test('one article split across page boundaries, including smaller server limits', async () => {
  for (const size of [1000, 250]) {
    const fetchPage = async (q) => {
      assert.match(q, /select=id,ref_id,type&order=id.asc/)
      const cursor = q.split('&id=gt.')[1] ?? ''
      return rows.filter(r => r.id > cursor).slice(0, size)
    }
    const result = []
    for await (const page of articleItemPages(fetchPage)) result.push(...page)
    assert.deepEqual(result, rows)
  }
})
test('fails closed on repeated pages', async () => {
  const pages = articleItemPages(async () => rows)
  await pages.next()
  await assert.rejects(pages.next(), /item_cursor_not_advancing/)
})
