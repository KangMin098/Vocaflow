import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'

test('private context workbook separates solutions and preserves existing editions',()=>{
 const dir=join(mkdtempSync(join(tmpdir(),'everyen-context-')),'book')
 const run=()=>spawnSync(process.execPath,[fileURLToPath(new URL('./everyen-context.mjs',import.meta.url)),dir],{encoding:'utf8'})
 const first=run()
 assert.equal(first.status,0,first.stderr)
 const read=role=>readFileSync(join(dir,role+'.html'),'utf8')
 const student=read('student'),teacher=read('teacher')
 const ids=s=>[...s.matchAll(/<article><strong>(\d\d-\d)/g)].map(m=>m[1])
 assert.equal(new Set(ids(student)).size,80)
 assert.deepEqual(ids(student),ids(teacher))
 assert.equal(student.match(/<section /g).length,20)
 assert.equal(student.match(/type="checkbox"/g).length,80)
 assert.equal(student.match(/________/g).length,20)
 assert.doesNotMatch(student,/data-answer|data-key|type="hidden"|<input[^>]* checked[ =>]/)
 const transfer=JSON.parse(readFileSync(new URL('./everyen-transfer.json',import.meta.url),'utf8').replace(/^\uFEFF/,''))
 assert.equal(transfer.length,20)
 for(const t of transfer){
  assert.equal(t.choices[t.answer],t.word)
  assert.equal(new Set(t.choices).size,3)
  assert.ok(t.reasons.every(r=>r&&!student.includes(r)))
  assert.ok(t.reasons.every(r=>teacher.includes(r)))
  assert.ok(!teacher.split('id="p14"')[0].includes(t.collocation))
 }
 assert.notEqual(run().status,0)
 assert.equal(read('student'),student)
})
