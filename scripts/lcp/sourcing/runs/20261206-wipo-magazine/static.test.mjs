// scripts/lcp/sourcing/runs/20261206-wipo-magazine/static.test.mjs
// Offline checks only: no fetching, ingest, database clients or mutations.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { SEED_CATALOG_SOURCES, LIBRARY_BOOKS_SOURCES, BOOK_BODY_SOURCES, committableSources } from '../../../../../apps/web/src/lib/library/sourcing/committable.ts'
const base=new URL('./',import.meta.url)
const read=name=>JSON.parse(fs.readFileSync(new URL(name,base),'utf8'))
const evidence=read('evidence.json'),status=read('status.json'),checks=read('db-source-checks.json'),candidates=read('candidates.json')
const articleSource=fs.readFileSync(new URL('../../../../../apps/web/src/lib/library/sourcing/article-commit.ts',base),'utf8')
const seedSource=fs.readFileSync(new URL('../../../../../apps/web/src/lib/library/seed-fetchers/index.ts',base),'utf8')
const collector=fs.readFileSync(new URL('../../../../acp/collect-daily.mjs',base),'utf8')
test('live source CHECK evidence covers all four receivers and none admits WIPO aliases',()=>{
 assert.equal(checks.constraints.length,4)
 assert.deepEqual(checks.constraints.map(c=>c.table_name).sort(),['library_article_seed_catalog','library_articles','library_books','library_seed_catalog'])
 for(const check of checks.constraints){
  assert.match(check.definition,/^CHECK /)
  const allowed=[...check.definition.matchAll(/'([^']+)'::text/g)].map(m=>m[1])
  assert.ok(allowed.length>0)
  for(const alias of ['wipo','wipo_magazine','wipo-magazine'])assert.ok(!allowed.includes(alias))
 }
})
test('current source admission rejects WIPO instead of using manual or another source',()=>{
 for(const alias of ['wipo','wipo_magazine']){
  assert.ok(!SEED_CATALOG_SOURCES.includes(alias))
  assert.ok(!LIBRARY_BOOKS_SOURCES.includes(alias))
  assert.ok(!BOOK_BODY_SOURCES.includes(alias))
  const plan=committableSources([alias])
  assert.deepEqual(plan.ok,[])
  assert.equal(plan.refused.length,1)
  assert.match(plan.refused[0].reason,/source CHECK/)
 }
})
test('actual article-body allowlist, seed dispatch and ACP collection do not contain a WIPO receiver',()=>{
 const articleList=articleSource.match(/export const ARTICLE_BODY_SOURCES\s*=\s*\[([^\]]+)\]/)?.[1]
 assert.ok(articleList)
 assert.doesNotMatch(articleList,/wipo/i)
 assert.doesNotMatch(seedSource,/\bwipo(?:_magazine)?\b/i)
 assert.doesNotMatch(collector,/\bwipo(?:_magazine)?\b/i)
})
test('historical 3.0 IGO and later 4.0 observations retain their exact version and proof level',()=>{
 assert.equal(evidence.issue_observations.length,4)
 assert.equal(evidence.issue_observations.find(i=>i.issue==='2021-01').license_observed,'CC BY 3.0 IGO')
 assert.equal(evidence.issue_observations.find(i=>i.issue==='2024-01').license_observed,'CC BY 4.0')
 assert.ok(evidence.issue_observations.every(i=>i.license_basis&&i.metadata_url))
 assert.ok(evidence.issue_observations.every(i=>i.article_byline_verified===false&&i.individual_article_exceptions_verified===false))
 assert.equal(candidates.length,0)
 assert.equal(status.receivable_pass_candidates,0)
})
test('robots access is not promoted into copyright, body verification or image permission',()=>{
 assert.equal(evidence.robots.crawler_permission_is_copyright_permission,false)
 assert.equal(evidence.robots.repository_robots_verified,false)
 assert.equal(evidence.policy.third_party_images_covered,false)
 assert.equal(evidence.policy.blanket_article_verification,false)
 assert.equal(evidence.text_image_separation.implemented,false)
 assert.equal(evidence.access.article_body_available,'not_tested')
})
test('the delivered result records no body, image, write, or CHECK-change execution',()=>{
 assert.equal(status.operations.db_metadata_selects,1)
 for(const[k,v]of Object.entries(status.operations))if(k!=='db_metadata_selects')assert.equal(v,0,k)
 assert.ok(evidence.issue_observations.every(i=>i.pdf_opened_or_downloaded===false))
 assert.equal(status.disposition,'hold_no_candidate_creation')
})
