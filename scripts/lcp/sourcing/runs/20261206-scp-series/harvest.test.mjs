// scripts/lcp/sourcing/runs/20261206-scp-series/harvest.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {authors,listQuery,memberQuery,toRow,slug} from './harvest.mjs'
const child=(id,tags=['tale'])=>({url:`http://scp-wiki.wikidot.com/${id}`,wikidotInfo:{title:id,tags,createdAt:'2020-01-01T00:00:00Z'},attributions:[{type:'AUTHOR',user:{name:'Child Author'}}]})
const hub=(extra={})=>({url:'http://scp-wiki.wikidot.com/test-hub',wikidotInfo:{title:'Test Hub',rating:4,voteCount:5,tags:['series-hub','science-fiction','_licensebox'],createdAt:'2021-01-01T00:00:00Z',children:[child('a'),child('b')]},attributions:[{type:'SUBMITTER',user:{name:'Submitter'}},{type:'AUTHOR',user:{name:'Author'}}],...extra})
test('metadata query never fetches bodies or images and restricts English host',()=>{
 for(const query of [listQuery(),memberQuery(hub().url)])assert.doesNotMatch(query,/\b(source|textContent|revisions|thumbnailUrl)\b/)
 assert.match(listQuery(),/startsWith:"http:\/\/scp-wiki\.wikidot\.com\//)
 assert.match(listQuery(),/series-hub/);assert.match(listQuery(),/canon-hub/)
})
test('author attribution prefers authors to submitters',()=>assert.deepEqual(authors(hub()),['Author']))
test('unknown order and item rights remain hold; member links never merge editions',()=>{
 const {row}=toRow(hub(),1,'2026-12-06',{appeal:'기묘한 연구소의 여러 사건을 연결해 본다.',audience_fit:{child:0,teen:.6,adult:.8},cautions:['공포']})
 assert.equal(row.curation_meta.content_type,'series');assert.equal(row.curation_meta.item_license_verified,false)
 assert.match(row.curation_meta.rights_hold_reason,/미확인/);assert.equal(row.curation_meta.series.reading_order,null)
 assert.equal(row.curation_meta.series.complete,false)
 assert.equal(row.curation_meta.series.members.length,2)
 assert.deepEqual(row.curation_meta.series.existing_item_links.map(x=>[x.source_id,x.relation]),[['a','member_of'],['b','member_of']])
 assert.match(row.curation_meta.attribution_text,/Author/);assert.match(row.curation_meta.attribution_text,/CC BY-SA 3.0/)
 assert.equal(row.curation_meta.body_source,null);assert.equal(row.word_count,null)
})
test('unsafe members reject whole series instead of silently trimming narrative',()=>{
 const n=hub();n.wikidotInfo.children[1]=child('b',['tale','body-horror'])
 assert.equal(toRow(n,1,'2026-12-06').excluded,'unsafe_or_translated_members')
})
test('missing membership is not fabricated; supporting fragments are not chapters',()=>{
 const n=hub();n.wikidotInfo.children=[child('fragment:a',['fragment']),child('a')]
 assert.equal(toRow(n,1,'2026-12-06').excluded,'membership_unavailable_or_not_series')
})
test('translated or foreign-site work cannot enter English shortlist',()=>{
 const n=hub({translationOf:{url:'http://scp-cn.wikidot.com/original'}})
 assert.equal(toRow(n,1,'2026-12-06').excluded,'translated_work')
 assert.throws(()=>slug('https://evil.example/scp-1'))
})
