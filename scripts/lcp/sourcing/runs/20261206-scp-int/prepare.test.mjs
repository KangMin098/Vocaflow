// scripts/lcp/sourcing/runs/20261206-scp-int/prepare.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewNode,groupDiscoveries,canonicalUrl} from './prepare.mjs'
const a=(type,name,isCurrent=true)=>({type,user:{name},isCurrent})
function node(overrides={}){
 return {url:'http://scp-wiki.wikidot.com/scp-123-ko',wikidotInfo:{title:'A Tale',tags:['international','scp','_ko'],rating:50},attributions:[a('AUTHOR','Original',false),a('TRANSLATOR','Translator')],alternateTitles:[],translationOf:{url:'http://scpko.wikidot.com/scp-123-ko',attributions:[a('AUTHOR','Original')]},translations:[{url:'http://scp-int.wikidot.com/scp-123-ko'}],...overrides}
}
test('complete translation metadata stays excluded without item license and body path',()=>{
 const r=reviewNode(node())
 assert.equal(r.translation_metadata_complete,true)
 assert.equal(r.origin_branch,'ko')
 assert.equal(r.english_translation_status,'archive_and_crom_relation')
 assert.match(r.attribution_text,/Original/)
 assert.match(r.attribution_text,/Translator/)
 assert.equal(r.receivable_eligible,false)
 assert.equal(r.item_license_verified,false)
 assert.equal(r.body_source,null)
 assert.ok(r.exclusion_reasons.includes('wikidot_automated_read_terms_restriction'))
})
test('submitter and creator are never promoted to author or translator',()=>{
 const r=reviewNode(node({attributions:[a('SUBMITTER','Uploader')],translationOf:{url:'https://scpko.wikidot.com/scp-123-ko',attributions:[a('SUBMITTER','AnotherUploader')]}}))
 assert.equal(r.translation_metadata_complete,false)
 assert.deepEqual(r.original_authors,[])
 assert.deepEqual(r.translators,[])
 assert.equal(r.attribution_text,null)
})
test('historical translator attribution is retained but not presented as verified current credit',()=>{
 const r=reviewNode(node({attributions:[a('AUTHOR','Original',false),a('TRANSLATOR','OldTranslator',false)]}))
 assert.deepEqual(r.translators,[])
 assert.ok(r.exclusion_reasons.includes('translator_unverified_submitter_is_not_translator'))
 assert.equal(r.attribution_metadata.length,2)
})
test('no original relation and no content tag cannot enter candidate metadata',()=>{
 const r=reviewNode(node({translationOf:null,wikidotInfo:{title:'Hub',tags:['hub','international'],rating:100}}))
 assert.equal(r.translation_metadata_complete,false)
 assert.ok(r.exclusion_reasons.includes('original_translation_relation_unverified'))
 assert.ok(r.exclusion_reasons.includes('not_supported_story_or_scp'))
})
test('teen exclusions survive apparently complete attribution',()=>{
 const r=reviewNode(node({wikidotInfo:{title:'Example',tags:['scp','gore'],rating:20}}))
 assert.ok(r.exclusion_reasons.includes('teen_exclusion_tags'))
 assert.equal(r.translation_metadata_complete,false)
})
test('explicit original relation groups INT/EN editions and finds existing SCP id',()=>{
 const en=reviewNode(node())
 const int=reviewNode(node({url:'https://scp-int.wikidot.com/scp-123-ko'}))
 const groups=groupDiscoveries([en,int],[{source:'scp_wiki',source_id:'scp-123-ko',source_url:'http://scp-wiki.wikidot.com/scp-123-ko',title:'Existing'}])
 assert.equal(groups.length,1)
 assert.equal(groups[0].editions.length,2)
 assert.equal(groups[0].existing_catalog_matches.length,1)
})
test('equal titles with different originals do not merge',()=>{
 const first=reviewNode(node())
 const second=reviewNode(node({url:'https://scp-wiki.wikidot.com/other',translationOf:{url:'https://scp-jp.wikidot.com/other',attributions:[a('AUTHOR','Second')]}}))
 assert.equal(groupDiscoveries([first,second],[]).length,2)
 assert.equal(canonicalUrl('javascript:alert(1)'),null)
})
