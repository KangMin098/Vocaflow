// scripts/textbook/_codex-execution.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { codexExecutionProof } from './_codex-execution.mjs'

test('Codex proof binds four successful executions to exact role files, sessions and item digest', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vf-codex-proof-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.mkdirSync(path.join(dir, 'blind'))
  const digest = 'a'.repeat(64)
  const records = []
  const hash = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  for (const phase of ['blind', 'setter', 'analyst', 'tutor']) {
    const persona = phase === 'blind' ? 'setter' : phase
    const input = phase === 'blind' ? path.join(dir, 'blind/chunk-01.setter.blind.json') : path.join(dir, `chunk-01.${persona}.json`)
    const output = input.replace(/\.json$/, '.out.json')
    fs.writeFileSync(input, JSON.stringify({ model:'codex', items:[{id:'item',reviewed_digest:digest}] }))
    fs.writeFileSync(output, JSON.stringify({reviewer_model:'codex',reviewer_session:`s-${persona}`,items:[{id:'item',reviewed_digest:digest}]}))
    records.push({run:'run',chunk:'01',persona,step:persona==='setter'?(phase==='blind'?'blind':'open'):null,exit:0,broken:0,session:`s-${persona}`,input_sha256:hash(input),output_sha256:hash(output)})
  }
  const log = path.join(dir, 'codex-runs.jsonl')
  const save = rows => fs.writeFileSync(log, rows.map(r => JSON.stringify(r)).join('\n'))
  save(records)
  assert.ok(codexExecutionProof(dir, 'run', 'item', digest))
  assert.equal(codexExecutionProof(dir, 'run', 'item', 'b'.repeat(64)), null)
  assert.equal(codexExecutionProof(dir, 'other', 'item', digest), null)
  assert.equal(codexExecutionProof(dir, 'run', 'other', digest), null)
  for (let index=0; index<4; index++) {
    save(records.filter((_,i)=>i!==index))
    assert.equal(codexExecutionProof(dir,'run','item',digest),null)
    save(records.map((r,i)=>i===index?{...r,exit:1}:r))
    assert.equal(codexExecutionProof(dir,'run','item',digest),null)
    save(records.map((r,i)=>i===index?{...r,session:'other'}:r))
    assert.equal(codexExecutionProof(dir,'run','item',digest),null)
  }
  save(records)
  save(records.map(r => ({...r, transport:'stdin-readonly-typo'})))
  assert.equal(codexExecutionProof(dir,'run','item',digest),null)
  save(records.map(r => ({...r, transport:'file'})))
  assert.ok(codexExecutionProof(dir,'run','item',digest))
  save(records)
  fs.appendFileSync(path.join(dir,'chunk-01.tutor.out.json'),' ')
  assert.equal(codexExecutionProof(dir,'run','item',digest),null)
})
