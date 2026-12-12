// scripts/lcp/sourcing/runs/20261206-hathitrust-path-audit/core.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {authorsCompatible,identify,pathEligibility,titleVariants} from './core.mjs'
test('bibliographic by-line and novel suffix are removed without general prefix matching',()=>{
 assert.ok(identify({title:'Mosquitoes, a novel, by William Faulkner',author:'William Faulkner'},{title:'Mosquitoes',author:'Faulkner, William'}))
 assert.equal(identify({title:'Three Lives and Other Stories',author:'Gertrude Stein'},{title:'Three Lives',author:'Gertrude Stein'}),null)
})
test('surname collision and conflicting given names do not identify a work',()=>{
 assert.equal(authorsCompatible('Alice Brown','John Brown'),false)
 assert.equal(authorsCompatible('John Richard Brown','John Robert Brown'),false)
 assert.equal(authorsCompatible('Brown','Alice Brown'),false)
 assert.ok(authorsCompatible('G. K Chesterton','G. K. (Gilbert Keith) Chesterton'))
})
test('diacritics, initials, surname-first and dates are compatible',()=>{
 assert.ok(authorsCompatible('Pádraic Colum','Colum, Padraic, 1881-1972'))
 assert.ok(authorsCompatible('Dorothy L Sayers','Dorothy L. Sayers'))
})
test('explicit alternate title is accepted, arbitrary substring is not',()=>{
 assert.ok(identify({title:'A high wind in Jamaica <The innocent voyage>',author:'Richard Hughes'},{title:'The Innocent Voyage',author:'Richard Hughes'}))
 assert.equal(identify({title:'Poems',author:'Alice Brown'},{title:'Collected Poems',author:'Alice Brown'}),null)
})
test('a curated alias requires author identity in both directions',()=>{
 const alias={a:{title:'Peter Pan',author:'J. M. Barrie'},b:{title:'Peter and Wendy',author:'J. M. Barrie'},evidence:'fixture: explicit curated title alias'}
 assert.ok(identify(alias.a,alias.b,[alias]))
 assert.equal(identify({...alias.a,author:'John Brown'},alias.b,[alias]),null)
})
test('volume and collection mismatch is never silently merged',()=>{
 assert.equal(identify({title:'Stories: Volume 2',author:'Alice Brown'},{title:'Stories: Volume 1',author:'Alice Brown'}),null)
 assert.equal(identify({title:'Stories: Volume 2',author:'Alice Brown'},{title:'Stories',author:'Alice Brown'}),null)
})
test('source id collision cannot override title and author',()=>{
 assert.equal(identify({source:'hathitrust',source_id:'42',title:'A Story',author:'Alice Brown'},{source:'gutenberg',source_id:'42',title:'Different',author:'Jane Doe'}),null)
})
test('rights hold, null path, language and unsupported source remain blocked',()=>{
 const r={source:'gutenberg',source_id:'42',language:'en',curation_meta:{rights:{verdict:'pass'}}}
 assert.ok(pathEligibility(r,['gutenberg']).eligible)
 assert.equal(pathEligibility({...r,curation_meta:{rights:{verdict:'hold'}}},['gutenberg']).eligible,false)
 assert.equal(pathEligibility({...r,curation_meta:{...r.curation_meta,body_source:null}},['gutenberg']).eligible,false)
 assert.equal(pathEligibility({...r,language:'fr'},['gutenberg']).eligible,false)
 assert.equal(pathEligibility(r,['standard_ebooks']).eligible,false)
})
test('catalog grouping primary=false does not erase a legal alternate edition',()=>{
 const r={source:'gutenberg',source_id:'42',language:'en',curation_meta:{rights:{verdict:'pass'},work:{primary:false}}}
 assert.ok(pathEligibility(r,['gutenberg']).eligible)
})
