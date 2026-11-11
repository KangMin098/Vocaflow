// scripts/dict/semantic-audit/run-20261111-hold-followup/prepare-intake.mjs
// Offline scheduling only; priority does not decide content correctness.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const dir = import.meta.dirname
const base = path.join(dir, '../run-20261111-reading-expansion')
const read = (name) => JSON.parse(fs.readFileSync(path.join(base, name), 'utf8'))
const repaired = new Set(['reading-repairs', 'reading-final-repairs'].flatMap((name) => read(`${name}/semantic-patches.json`)).map((row) => row.word))
const rows = []
for (const name of fs.readdirSync(base).filter((name) => /^chunk-\d{3}\.out\.json$/.test(name))) {
  const original = read(name.replace('.out', ''))
  for (const row of read(name)) {
    if (row.verdict !== 'hold' || repaired.has(row.word)) continue
    const input = original.find((value) => value.word === row.word)
    assert(input)
    rows.push({ word: row.word, why: row.why, source_chunk: name, input,
      priority: /meaning|sense|null|정의|뜻|예문|품사|번역|누락|절단|잘려|한 글자/i.test(row.why) ? 1 : 0 })
  }
}
assert.equal(rows.length, 1051)
rows.sort((a, b) => b.priority - a.priority || (b.input.book_count + b.input.article_count) - (a.input.book_count + a.input.article_count) || a.word.localeCompare(b.word))
const root = rows.splice(0, 76).map((row) => ({ ...row, owner: 'root' }))
const owners = ['vocab', 'library', 'learning']
rows.forEach((row, index) => { row.owner = owners[index % owners.length] })
const all = [...root, ...rows]
assert.equal(new Set(all.map((row) => row.word)).size, all.length)
fs.writeFileSync(path.join(dir, 'intake.json'), `${JSON.stringify(all, null, 2)}\n`)
console.log(JSON.stringify({ words: all.length, owners: ['root', ...owners].map((owner) => ({ owner, count: all.filter((row) => row.owner === owner).length })) }))
