// scripts/lcp/sourcing/runs/20261206-vikidia/eligibility.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {wildcardAllowed,isChallenge,evaluate} from './eligibility.mjs'
const robots={status:200,blocked:false,robots_text:'# Cloudflare appends AI signals\nUser-agent: *\nAllow: /w/load.php\nAllow: /w/resources/\nDisallow: /w/\nDisallow: /wiki/Special:\nDisallow: /wiki/Template:'}
test('renderer exceptions never grant API access',()=>{
 assert.equal(wildcardAllowed(robots.robots_text,'/w/load.php'),true)
 assert.equal(wildcardAllowed(robots.robots_text,'/w/api.php'),false)
 assert.equal(wildcardAllowed(robots.robots_text,'/wiki/Special:AllPages'),false)
 assert.equal(wildcardAllowed(robots.robots_text,'/wiki/Vikidia:Copyrights'),true)
})
test('plain robots comment naming Cloudflare is not a challenge',()=>{
 assert.equal(isChallenge(200,'text/plain',robots.robots_text),false)
 assert.equal(isChallenge(403,'text/html','<title>Just a moment...</title>'),true)
})
test('blocked legal verification cannot become licensed catalogue rows',()=>{
 const r=evaluate(robots,{status:403,challenge:true})
 assert.equal(r.eligible_for_harvest,false);assert.equal(r.license_verified,false)
 assert.equal(r.catalogue_rows,0);assert.equal(r.api_requests,0);assert.equal(r.article_body_downloads,0)
})
