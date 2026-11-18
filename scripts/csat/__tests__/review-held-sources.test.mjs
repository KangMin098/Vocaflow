// scripts/csat/__tests__/review-held-sources.test.mjs
//
// S39 · 작업 F R-6 — 검수 · 발행 드레인은 사용자 결정 전 출처(a2-fix-20261117 · a4-fill-20261117)를 기본으로 빼고
// --include-source 로만 넣는다. 집어서 발행하면 그 문항의 오답 따라가 보기가 닫힌다.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import test from 'node:test'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

import { buildUnits } from '../lib-evidence-units.mjs'
import { HELD_SOURCES, heldSummary, parseIncludeSources, splitHeldSources } from '../lib-held-sources.mjs'

const CLI = fileURLToPath(new URL('../review-drain.mjs', import.meta.url))

test('기본으로 빼는 출처 셋 — 작업 F 새 판 1 · 2차 · A-4 초안', () => {
  assert.deepEqual([...HELD_SOURCES], ['a2-fix-20261117', 'a2-fix2-20261117', 'a4-fill-20261117'])
})

test('splitHeldSources — 출처가 없거나 다른 행은 그대로 · 넣겠다고 적은 출처만 들어간다', () => {
  const rows = [{ id: 1, source: 'a2-fix-20261117' }, { id: 2, source: 'a4-fill-20261117' }, { id: 3, source: 'drain' }, { id: 4, source: null }, { id: 5 }]
  const a = splitHeldSources(rows)
  assert.deepEqual(a.kept.map((r) => r.id), [3, 4, 5])
  assert.deepEqual(a.held.map((r) => r.id), [1, 2])
  const b = splitHeldSources(rows, parseIncludeSources('a4-fill-20261117'))
  assert.deepEqual(b.kept.map((r) => r.id), [2, 3, 4, 5])
  assert.deepEqual(b.held.map((r) => r.id), [1])
  assert.deepEqual([...parseIncludeSources(' a , b ,, ')], ['a', 'b'])
  assert.deepEqual([...parseIncludeSources(null)], [])
  assert.match(heldSummary(a.held), /사용자 결정 전 출처 2행을 뺐다\(a2-fix-20261117 1 · a4-fill-20261117 1\)/)
  assert.equal(heldSummary([]), '')
})

test('export · publish 가 같은 거름을 쓴다(소스)', () => {
  const src = fs.readFileSync(CLI, 'utf8')
  assert.equal(src.split("splitHeldSources(pool, parseIncludeSources(arg('include-source')))").length - 1, 2)
  assert.match(src, /select\('id, item_id, version, status, analyst_run, source'\)/)
})

const passage = 'A father realized that he had been wrong.'
const units = buildUnits(passage).units
async function runPublish(args) {
  const rows = [
    { id: 'workf', item_id: 'H2603G3#18', version: 3, status: 'in_review', source: 'a2-fix-20261117', answer_locus: { quote: passage, sentence_index: [1] } },
    { id: 'a4', item_id: 'H2603G3#19', version: 2, status: 'in_review', source: 'a4-fill-20261117', answer_locus: { quote: passage, sentence_index: [1] } },
    { id: 'plain', item_id: 'H2603G3#20', version: 1, status: 'in_review', source: 'drain', answer_locus: { quote: passage, sentence_index: [1] } },
  ]
  const writes = []
  const server = http.createServer(async (req, res) => {
    let body = ''
    for await (const part of req) body += part
    const url = decodeURIComponent(req.url)
    res.setHeader('Content-Type', 'application/json')
    if (url.startsWith('/rest/v1/csat_item_analyses')) return res.end(JSON.stringify(rows))
    if (url.startsWith('/rest/v1/rpc/csat_current_units_many')) {
      const asked = JSON.parse(body).p_items ?? rows.map((r) => r.item_id)
      return res.end(JSON.stringify(rows.filter((r) => asked.includes(r.item_id)).map((row) => ({ item_id: row.item_id, units, units_version: 3, units_hash: 'units', input_hash: 'input' }))))
    }
    if (url.startsWith('/rest/v1/rpc/csat_publish_hakpyeong')) {
      const p = JSON.parse(body)
      writes.push(...p.p_analyses)
      return res.end(JSON.stringify(p.p_analyses.map((id) => ({ item_id: rows.find((r) => r.id === id).item_id, ok: true }))))
    }
    res.statusCode = 500
    res.end(JSON.stringify({ message: 'Unexpected request' }))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    const child = spawn(process.execPath, [CLI, 'publish', ...args], {
      cwd: fileURLToPath(new URL('.', import.meta.url)), windowsHide: true,
      env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${server.address().port}`, SUPABASE_SERVICE_ROLE_KEY: 'test-only' },
    })
    let output = ''
    child.stdout.on('data', (part) => { output += part })
    child.stderr.on('data', (part) => { output += part })
    const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve) })
    return { code, output, writes }
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('publish — 기본은 사용자 결정 전 출처를 발행 RPC 에 보내지 않고 뺀 수를 말한다', async () => {
  const r = await runPublish([])
  assert.equal(r.code, 0, r.output)
  assert.deepEqual(r.writes, ['plain'])
  assert.match(r.output, /사용자 결정 전 출처 2행을 뺐다/)
})

test('publish — --items 로 집어도 빼고, --include-source 로 적은 출처만 넣는다', async () => {
  const a = await runPublish(['--items', 'H2603G3#18,H2603G3#20'])
  assert.equal(a.code, 0, a.output)
  assert.deepEqual(a.writes, ['plain'])
  const b = await runPublish(['--include-source', 'a2-fix-20261117'])
  assert.equal(b.code, 0, b.output)
  assert.deepEqual(b.writes.sort(), ['plain', 'workf'])
  assert.match(b.output, /a4-fill-20261117 1/)
})
