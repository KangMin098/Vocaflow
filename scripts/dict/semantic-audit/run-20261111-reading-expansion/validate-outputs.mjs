// scripts/dict/semantic-audit/run-20261111-reading-expansion/validate-outputs.mjs
// Offline validation; never reads or writes the database.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { gateCollocations, gateSynonyms, gateIpa } from '../../w0906-fill-gates.mjs'

const dir = path.dirname(fileURLToPath(import.meta.url))
const gates = { collocations: gateCollocations, synonyms: gateSynonyms, ipa: gateIpa }
const summary = { completed_chunks: 0, words: 0, fills: {}, verdicts: {}, normalized_ipa: 0 }
const failures = []
for (const name of fs.readdirSync(dir).filter(n => /^chunk-\d{3}\.out\.json$/.test(n)).sort()) {
  const checkpoint = structuredClone(summary)
  try {
    const input = JSON.parse(fs.readFileSync(path.join(dir, name.replace('.out', '')), 'utf8'))
    const output = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))
    assert.equal(output.length, input.length, `${name}: length`)
    for (let i = 0; i < input.length; i++) {
      const before = input[i]
      const row = output[i]
      const label = `${name}:${i}:${before.word}`
      assert.equal(row.word, before.word, `${label}: order`)
      assert.ok(['no_obvious_issue', 'hold', 'fix'].includes(row.verdict), `${label}: verdict`)
      assert.ok(!JSON.stringify(row).includes('\uFFFD'), `${label}: replacement character`)
      const fills = row.fills ?? {}
      const skips = row.skips ?? {}
      const need = before.need ?? []
      assert.deepEqual(Object.keys(fills).concat(Object.keys(skips)).sort(), [...need].sort(), `${label}: needs partition`)
      for (const [field, value] of Object.entries(fills)) {
        assert.ok(Object.hasOwn(gates, field), `${label}: field ${field}`)
        const normalized = gates[field](value, row.word)
        assert.ok(normalized, `${label}: gate ${field}`)
        if (field === 'ipa') {
          if (normalized !== value) summary.normalized_ipa++
        } else assert.deepEqual(normalized, value, `${label}: lossy normalization ${field}`)
        summary.fills[field] = (summary.fills[field] ?? 0) + 1
      }
      for (const reason of Object.values(skips)) assert.ok(typeof reason === 'string' && reason.trim().length >= 6, `${label}: skip reason`)
      if (row.verdict === 'hold') assert.ok(typeof row.why === 'string' && row.why.trim().length >= 6, `${label}: hold reason`)
      if (row.verdict === 'fix') {
        assert.ok(Array.isArray(row.changes) && row.changes.length > 0, `${label}: changes`)
        assert.ok(Array.isArray(row.sources) && row.sources.length > 0, `${label}: sources`)
        assert.ok(fs.existsSync(path.join(dir, name.replace('.out', '.before'))), `${label}: original snapshot`)
      }
      summary.verdicts[row.verdict] = (summary.verdicts[row.verdict] ?? 0) + 1
      summary.words++
    }
    summary.completed_chunks++
  } catch (error) { Object.assign(summary, checkpoint); failures.push(`${name}: ${error.message}`) }
}
console.log(JSON.stringify({ ...summary, failures }, null, 2))
if (failures.length) process.exitCode = 1
