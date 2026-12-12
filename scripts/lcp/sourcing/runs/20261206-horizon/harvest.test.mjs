// scripts/lcp/sourcing/runs/20261206-horizon/harvest.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {parseList,articleId,toRow,LIST} from './harvest.mjs'
test('article slugs never include topic navigation, external hosts or republish pages',()=>{
 assert.equal(articleId('/en/horizon-magazine/science-story'),'science-story')
 for(const u of ['/en/horizon-magazine/topics/space','/en/horizon-magazine/republish-our-stories','https://evil.example/en/horizon-magazine/story','/en/horizon-magazine/story?body=1'])assert.equal(articleId(u),null)
})
test('popular ranks count articles once; image links cannot double rank or replace title',()=>{
 const html='<h2>Most popular</h2><a href="/en/horizon-magazine/story-a"><img src="no-download.jpg"></a><a href="/en/horizon-magazine/story-a">A scientific story title</a><p>By One Author</p><h2>Past articles</h2>'
 assert.deepEqual(parseList(html),[{id:'story-a',title:'A scientific story title',author:'One Author',popularity:1}])
})
test('listing metadata retains hold instead of converting blanket site policy to item pass',()=>{
 const r=toRow({id:'story',title:'A scientific story title',author:null,popularity:null},'2026-12-06')
 assert.equal(r.source_url,LIST+'/story');assert.equal(r.curation_meta.item_license_verified,false)
 assert.match(r.curation_meta.rights_hold_reason,/원저자/);assert.equal(r.curation_meta.body_source,null)
 assert.equal(r.curation_meta.reading_level.cefr,null);assert.equal(r.curation_meta.reading_level.official_age,null)
 assert.equal(r.curation_meta.republication.counter_integration_verified,false)
 assert.equal(r.word_count,null);assert.equal(r.published_year,null);assert.equal(r.cover_url,null)
})
