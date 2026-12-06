// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/audit.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import crypto from 'node:crypto'
const base=new URL('./',import.meta.url)
const read=name=>JSON.parse(fs.readFileSync(new URL(name,base),'utf8'))
const report=read('report.json'),all=read('all-641.json'),candidates=read('candidates.json'),catalog=read('catalog-metadata.json')
const raw=fs.readFileSync(new URL('../catalog/hathitrust.jsonl',base))
test('the complete 641 source identities each receive exactly one disposition',()=>{
 const source=raw.toString('utf8').trim().split(/\r?\n/).map(JSON.parse)
 assert.equal(source.length,641)
 assert.equal(all.length,641)
 assert.equal(new Set(all.map(r=>r.hathi.source_id)).size,641)
 assert.deepEqual(all.map(r=>r.hathi.source_id).sort(),source.map(r=>r.source_id).sort())
 assert.equal(Object.values(report.counts).reduce((a,b)=>a+b,0),641)
})
test('original HathiTrust bytes and every hold/null path remain unchanged',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),report.input.hathitrust_sha256)
 for(const r of all){assert.notEqual(r.hathi_rights?.verdict,'pass');assert.equal(r.hathi_body_source,null)}
})
test('every candidate binds to a real target with pass rights, English, supported adapter and source id',()=>{
 assert.equal(candidates.length,13)
 let paths=0
 for(const c of candidates)for(const p of c.paths){
  const target=catalog.find(r=>r.id===p.id)
  assert.ok(target)
  assert.equal(target.source,p.source)
  assert.equal(target.source_id,p.source_id)
  assert.notEqual(p.source,'hathitrust')
  assert.equal(target.curation_meta.rights.verdict,'pass')
  assert.match(target.language,/^(en|eng|english)$/i)
  assert.ok(report.supported_sources.includes(p.path.source))
  assert.ok(p.path.id)
  assert.equal(p.path.eligible,true)
  assert.deepEqual(p.path.reasons,[])
  paths++
 }
 assert.equal(paths,15)
})
test('all seven blocked identities and fourteen author conflicts stay out of the candidate paths',()=>{
 const accepted=new Set(candidates.flatMap(c=>c.paths.map(p=>`${c.hathi.source_id}:${p.id}`)))
 const blocked=all.filter(r=>r.disposition==='identity_match_but_blocked')
 assert.equal(blocked.length,7)
 for(const r of blocked)for(const m of r.matches){assert.equal(m.path.eligible,false);assert.ok(!accepted.has(`${r.hathi.source_id}:${m.id}`))}
 const conflicts=read('identity-conflicts.json')
 assert.equal(conflicts.length,14)
 for(const r of conflicts)assert.ok(!accepted.has(`${r.hathi_source_id}:${r.target.id}`))
})
test('saved snapshots are bound by the reported hashes',()=>{
 for(const name of ['catalog','books'])assert.equal(crypto.createHash('sha256').update(fs.readFileSync(new URL(`${name}-metadata.json`,base))).digest('hex'),report.input[`${name}_metadata_sha256`])
})
