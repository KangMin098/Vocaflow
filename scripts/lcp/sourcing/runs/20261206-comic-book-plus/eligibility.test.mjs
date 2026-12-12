// scripts/lcp/sourcing/runs/20261206-comic-book-plus/eligibility.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {evaluate} from './eligibility.mjs'
test('observed 403 challenge prevents every catalog and body route',()=>{
 const actual=JSON.parse(fs.readFileSync(new URL('./preflight.json',import.meta.url),'utf8'))
 assert.equal(actual.status,403)
 const result=evaluate(actual)
 assert.equal(result.decision,'skip');assert.equal(result.candidates,0)
 assert.equal(result.robots_listing_permission_verified,false)
 for(const key of ['lists','item_pages','images','body','downloads','auth'])assert.equal(result.source_requests[key],0)
})
test('network errors, empty success and challenge cannot imply robots permission',()=>{
 for(const preflight of [{status:null,error:'timeout'},{status:200,robots_text:''},{status:200,robots_text:'<html>Just a moment...</html>',challenge:true}]){
  const result=evaluate(preflight)
  assert.equal(result.robots_available,false)
  assert.equal(result.harvest_eligible,0)
 }
})
test('readable robots alone cannot grant unverified path and terms permission',()=>{
 const result=evaluate({status:200,blocked:false,robots_text:'User-agent: *\nAllow: /'})
 assert.equal(result.robots_available,true)
 assert.equal(result.robots_listing_permission_verified,false)
 assert.equal(result.terms_listing_permission_verified,false)
 assert.equal(result.candidates,0)
})
