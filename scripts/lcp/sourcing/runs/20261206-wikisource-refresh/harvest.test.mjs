// scripts/lcp/sourcing/runs/20261206-wikisource-refresh/harvest.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {apiUrl,API,metadataParams,classify,rowFor} from './harvest.mjs'
const p={pageid:1,ns:0,title:'Test Work',pagelanguage:'en',lastrevid:3,categories:[{title:'Category:1950 works'},{title:'Category:PD-US-no-renewal'},{title:'Category:Science fiction short stories'}],revisions:[{timestamp:'2026-12-01T00:00:00Z'}]}
const opts={asOf:'2026-12-06',month:'2026-11'}
const claim=value=>({mainsnak:{datavalue:{value}}})
test('API URL only permits metadata reads and revision IDs, never bodies',()=>{
 const u=new URL(apiUrl(API,metadataParams([1,2])));assert.equal(u.searchParams.get('maxlag'),'5');assert.equal(u.searchParams.get('rvprop'),'ids|timestamp')
 assert.throws(()=>apiUrl(API,{action:'parse'}));assert.throws(()=>apiUrl(API,{action:'query',prop:'extracts'}));assert.throws(()=>apiUrl(API,{action:'query',prop:'revisions',rvprop:'content'}))
})
test('current per-page renewal category is required, site footer cannot prove original rights',()=>{
 assert.equal(rowFor({...p,categories:[{title:'Category:Science fiction short stories'}]},null,{},opts).excluded,'no_current_renewal_evidence')
 assert.equal(rowFor({...p,categories:[...p.categories,{title:'Category:PD-US-no-renewal-possible-copyright-violations'}]},null,{},opts).excluded,'no_current_renewal_evidence')
})
test('US renewal metadata never automatically grants KR/global rights',()=>{
 const {row}=rowFor(p,null,{},opts)
 assert.equal(row.language,'en');assert.match(row.curation_meta.rights_hold_reason,/한국 권리 검증 전 보류/)
 assert.equal(row.curation_meta.needs_legal_check,true);assert.equal(row.curation_meta.takedown_on_request,true)
 assert.equal(row.author,null);assert.equal(row.curation_meta.harvest.signals.monthly_pageviews,undefined);assert.equal(row.popularity_rank,null)
 assert.equal(row.word_count,null);assert.equal(row.curation_meta.body_source.source,'wikisource')
})
test('only missing source IDs are produced and ambiguous title matches are not merged',()=>{
 assert.equal(rowFor(p,null,{}, {...opts,existing:new Set(['Test_Work'])}).excluded,'already_catalogued')
 const {row}=rowFor(p,null,{}, {...opts,snapshots:[{source:'gutenberg',source_id:'2',title:'Test Work',author:'Unknown'}]})
 assert.equal(row.curation_meta.dedupe_candidates[0].match,'title_only_unverified');assert.equal(row.curation_meta.work,undefined)
})
test('known translations, foreign originals, old editions and non-fiction are excluded',()=>{
 assert.equal(rowFor({...p,pagelanguage:'fr'},null,{},opts).excluded,'not_english')
 assert.equal(rowFor(p,{claims:{P407:[claim({id:'Q150'})]}},{},opts).excluded,'translated_or_non_english_original')
 assert.equal(rowFor({...p,categories:[{title:'Category:1920 works'},...p.categories]},null,{},opts).excluded,'outside_1931_1963')
 assert.equal(classify({...p,categories:[...p.categories,{title:'Category:Poetry'}]},null,{}),null)
 assert.equal(classify({...p,categories:[...p.categories,{title:'Category:Animated films'}]},null,{}),null)
})
