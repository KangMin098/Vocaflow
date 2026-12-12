// scripts/lcp/sourcing/runs/20261206-oa-publisher-group/static.test.mjs
// Offline static/contract validation. Never executes the network probe.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { SEED_CATALOG_SOURCES, LIBRARY_BOOKS_SOURCES, BOOK_BODY_SOURCES, committableSources } from '../../../../../apps/web/src/lib/library/sourcing/committable.ts'
import { classifyLicense } from '../../../../../apps/web/src/lib/library/sourcing/rights.ts'
const base=new URL('./',import.meta.url)
const read=name=>JSON.parse(fs.readFileSync(new URL(name,base),'utf8'))
const evidence=read('evidence.json'),robots=read('robots-observations.json').observations,db=read('db-source-checks.json'),candidates=read('candidates.json')
const aliases=['ucl','uclpress','ucl_press','springer','springeropen','springer_open','openbook','openbookpublishers','open_book_publishers','ubiquity','ubiquitypress','ubiquity_press']
test('actual four table CHECK snapshots do not admit any grouped publisher alias',()=>{
 assert.equal(db.constraints.length,4)
 assert.deepEqual(db.constraints.map(c=>c.table_name).sort(),['library_article_seed_catalog','library_articles','library_books','library_seed_catalog'])
 for(const c of db.constraints){
  const allowed=[...c.definition.matchAll(/'([^']+)'::text/g)].map(m=>m[1])
  assert.ok(allowed.length>0)
  assert.ok(aliases.every(a=>!allowed.includes(a)))
 }
})
test('actual source/body admission rejects all publishers without manual substitution',()=>{
 for(const s of evidence.receivers.source_keys){
  assert.ok(!SEED_CATALOG_SOURCES.includes(s))
  assert.ok(!LIBRARY_BOOKS_SOURCES.includes(s))
  assert.ok(!BOOK_BODY_SOURCES.includes(s))
  const plan=committableSources([s]);assert.deepEqual(plan.ok,[]);assert.equal(plan.refused.length,1)
 }
 const article=fs.readFileSync(new URL('../../../../../apps/web/src/lib/library/sourcing/article-commit.ts',base),'utf8').match(/ARTICLE_BODY_SOURCES\s*=\s*\[([^\]]+)\]/)?.[1]
 assert.ok(article)
 for(const a of aliases)assert.ok(!article.includes(`'${a}'`))
 const seed=fs.readFileSync(new URL('../../../../../apps/web/src/lib/library/seed-fetchers/index.ts',base),'utf8')
 const acp=fs.readFileSync(new URL('../../../../acp/collect-daily.mjs',base),'utf8')
 for(const a of aliases)assert.ok(!new RegExp(`\\b${a}\\b`,'i').test(seed+'\n'+acp))
})
test('UCL 403 and OBP 429 are hard stops even if a cached robots view was permissive',()=>{
 assert.equal(robots.find(r=>r.source==='ucl_press').status,403)
 assert.equal(robots.find(r=>r.source==='open_book_publishers').status,429)
 for(const s of ['ucl_press','open_book_publishers']){
  const r=evidence.sources.find(r=>r.source===s)
  assert.equal(r.further_requests_after_block,0)
  assert.equal(r.individual_titles_screened,0)
  assert.equal(r.eligible_candidates,0)
 }
})
test('Ubiquity wildcard deny applies to the unchanged collector UA; named bot exceptions do not grant it access',()=>{
 const r=robots.find(r=>r.source==='ubiquity_press')
 assert.equal(r.status,200)
 assert.match(r.text,/User-agent:\s*\*\s*\nDisallow:\s*\/\s*(?:\n|$)/)
 assert.match(r.text,/User-agent:\s*OAI-SearchBot/)
 assert.doesNotMatch(r.text,/User-agent:\s*VocaflowCatalog/i)
 const record=evidence.sources.find(r=>r.source==='ubiquity_press')
 assert.equal(record.access,'robots_disallow_for_collector_stop')
 assert.equal(record.changed_user_agent_to_allowed_bot,false)
 const script=fs.readFileSync(new URL('probe-robots.mjs',base),'utf8')
 assert.match(script,/'User-Agent':'VocaflowCatalog\/1\.0 \(research\)'/)
 assert.match(script,/redirect:'manual'/)
 assert.match(script,/if\(fs\.existsSync\(output\)\)throw new Error/)
})
test('CC BY only does not admit NC, ND, SA, unknown or a publisher-level default',()=>{
 const allowed=s=>classifyLicense(s)==='cc_by'
 assert.ok(allowed('CC BY 4.0'))
 for(const s of ['CC BY-NC 4.0','CC BY-ND 4.0','CC BY-NC-ND 4.0','CC BY-SA 4.0','unknown'])assert.equal(allowed(s),false)
 assert.equal(evidence.selection_contract.individual_titles_screened,0)
 assert.equal(evidence.selection_contract.doab_novelty_checked,false)
 assert.equal(candidates.length,0)
})
test('counts distinguish unscreened inventories and requested cap from real eligible items',()=>{
 assert.equal(evidence.sources.length,4)
 assert.equal(evidence.selection_contract.target_cap,500)
 assert.equal(evidence.selection_contract.target_cap_is_actual_supply,false)
 for(const s of evidence.sources){assert.equal(s.total_catalog_size,null);assert.equal(s.individual_titles_screened,0);assert.equal(s.eligible_candidates,0)}
 const c=evidence.counts
 assert.equal(c.db_metadata_selects,1)
 for(const k of ['db_writes','source_check_changes','book_or_chapter_body_requests','pdf_or_epub_downloads','image_requests','existing_rows_changed','catalog_candidates_created','receivable_pass_candidates'])assert.equal(c[k],0)
})
