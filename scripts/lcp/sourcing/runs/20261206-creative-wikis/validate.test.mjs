// scripts/lcp/sourcing/runs/20261206-creative-wikis/validate.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {checkLead,validate} from './validate.mjs'
const evidence=JSON.parse(fs.readFileSync(new URL('./evidence.json',import.meta.url),'utf8'))
test('creator-labelled SCP canon cannot pass the original-only gate',()=>{
 const check=checkLead(evidence.leads.find(l=>l.key==='sxlaris'))
 assert.equal(check.eligible,false)
 assert.ok(check.missing.includes('original_only_verified'))
 assert.ok(check.missing.includes('specific_supported_license_version'))
})
test('official CC BY-SA policy and independent universe do not prove access/item provenance',()=>{
 const check=checkLead(evidence.leads.find(l=>l.key==='wayward'))
 assert.equal(check.eligible,false)
 assert.ok(!check.missing.includes('official_license_verified'))
 assert.ok(check.missing.includes('permitted_collection_path_verified'))
 assert.ok(check.missing.includes('item_provenance_verified'))
})
test('actual investigation yields no candidates and rejects out-of-scope collection',()=>{
 assert.equal(validate(evidence).eligible_sources,0)
 assert.equal(validate(evidence).catalog_candidates,0)
 const invalid=structuredClone(evidence);invalid.collection.api_requests=1
 assert.throws(()=>validate(invalid),/Out of authorized scope: api_requests/)
})
