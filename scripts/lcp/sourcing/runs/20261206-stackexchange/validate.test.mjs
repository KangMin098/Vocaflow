// scripts/lcp/sourcing/runs/20261206-stackexchange/validate.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {contributionEra,validateMetadataFields,validate} from './validate.mjs'
const evidence=JSON.parse(fs.readFileSync(new URL('./evidence.json',import.meta.url),'utf8'))
const robots=JSON.parse(fs.readFileSync(new URL('./robots.json',import.meta.url),'utf8'))
test('official contribution eras handle both UTC boundaries without relicensing old revisions',()=>{
 assert.equal(contributionEra('2011-04-07T23:59:59Z'),'CC-BY-SA-2.5')
 assert.equal(contributionEra('2011-04-08T00:00:00Z'),'CC-BY-SA-3.0')
 assert.equal(contributionEra('2018-05-01T23:59:59Z'),'CC-BY-SA-3.0')
 assert.equal(contributionEra('2018-05-02T00:00:00Z'),'CC-BY-SA-4.0')
 assert.throws(()=>contributionEra('unknown'),/timestamp/)
 assert.equal(evidence.license.item_revision_verified,false)
})
test('metadata allowlist excludes nested answer/comment/body fields and user images',()=>{
 assert.equal(validateMetadataFields(['.items','.backoff','question.question_id','question.title','question.content_license','question.owner','shallow_user.display_name','shallow_user.link']),true)
 for(const field of ['question.body','question.body_markdown','question.answers','question.comments','answer.body','comment.body','shallow_user.profile_image'])assert.throws(()=>validateMetadataFields([field]),/unapproved field/)
})
test('observed unavailable robots and absent receivers yield no candidates; body/dump operations rejected',()=>{
 const result=validate(evidence,robots)
 assert.equal(result.source_supported,false);assert.equal(result.qa_receiver,false)
 assert.equal(result.candidates,0);assert.equal(result.eligible,0)
 assert.deepEqual(robots.map(r=>r.status),[418,418,400,403])
 for(const key of ['question_body_requests','answer_body_requests','dump_downloads']){
  const invalid=structuredClone(evidence);invalid.scope[key]=1
  assert.throws(()=>validate(invalid,robots),/Out-of-scope operation/)
 }
})
