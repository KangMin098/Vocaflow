// scripts/lcp/sourcing/runs/20261206-cc-diff-mozilla/validate.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {robotsSummary,eligible,validate} from './validate.mjs'
const read=n=>JSON.parse(fs.readFileSync(new URL(n,import.meta.url),'utf8'))
const evidence=read('./evidence.json'),robots=read('./robots.json'),diff=read('./diff-policy.json')
test('duplicate wildcard blocks retain Mozilla crawl delay and admin restriction',()=>{
 const summary=robotsSummary(robots.find(x=>x.url.includes('mozilla')).robots_text)
 assert.equal(summary.crawl_delay_seconds,10)
 assert.ok(summary.disallow.includes('/wp-admin/'))
 assert.deepEqual(robotsSummary('User-agent: *\nDisallow:\n'),{disallow:[],crawl_delay_seconds:null})
})
test('site license or open robots cannot promote unverified item and unsupported receiver',()=>{
 for(const source of evidence.sources)assert.equal(eligible(source),false)
 assert.equal(evidence.sources.find(x=>x.source==='mozilla').site_license,null)
 assert.equal(diff.license_links[0],'https://creativecommons.org/licenses/by-sa/4.0/')
})
test('zero candidates preserve incidental redirect disclosure; content operations rejected',()=>{
 const result=validate(evidence,robots,diff)
 assert.equal(result.candidates,0);assert.equal(result.eligible,0)
 assert.equal(result.incidental_article_redirects,1)
 const invalid=structuredClone(evidence);invalid.scope.incidental_article_redirects=0
 assert.throws(()=>validate(invalid,robots,diff),/disclosure/)
 const content=structuredClone(evidence);content.scope.feed_requests=1
 assert.throws(()=>validate(content,robots,diff),/Out-of-scope acquisition/)
})
