// apps/web/src/lib/play-worksheets/__tests__/model.test.ts
import { describe,expect,it } from 'vitest'
import { playWorksheetParentGuide,renderPlayWorksheetDocument,PLAY_WORKSHEET_PARENT_GUIDE,type PlayWorksheetSpec } from '@vocaflow/library-pipeline/textbook-play-worksheet'
import { judgePressGate } from '@vocaflow/library-pipeline/textbook-press-gate'
import { worksheetHash,validatePlayWorksheetEntry,validatePlayWorksheetHtml,parsePlayWorksheetEntries,playWorksheetUnitRevision,isPlayWorksheetHtmlPath,playWorksheetAdmission,type PlayWorksheetEntry } from '../model'
const unit={id:'sky-things',courseIds:['day1','day2'],wordIds:['sun','moon','star'],quizId:'sky-quiz'}
const courses=[{id:'day1',revision:'1'},{id:'day2',revision:'2'}],quiz={id:'sky-quiz',revision:'3'}
function fixture():{entry:PlayWorksheetEntry;html:string}{
 const spec:PlayWorksheetSpec={schemaVersion:1,unitId:unit.id,unitRevision:playWorksheetUnitRevision(unit,courses,quiz),artifactRevision:'r1',title:'하늘 친구',vLevel:0,words:['sun','moon','star'],traceWords:['sun','moon'],matchWords:['star','sun','moon']}
 const html=renderPlayWorksheetDocument(spec),specSha256=worksheetHash(spec),htmlSha256=worksheetHash(html)
 return {html,entry:{unitId:unit.id,unitRevision:spec.unitRevision,artifactRevision:'r1',specSha256,htmlSha256,pages:2,htmlPath:'/worksheets/everyen-play/sky-things-r1.html',parentGuide:PLAY_WORKSHEET_PARENT_GUIDE,spec,review:{kind:'ai_review',model:'codex',producerId:'producer',reviewerId:'independent',specSha256,htmlSha256,checks:{word_picture:true,word_safety:true,trace:true,unique_match:true,print_layout:true},notes:'Independent reviewer examined both printed pages, source semantics and actual layout.'}}}
}
describe('native Play worksheets in the textbook admission path',()=>{
 it('renders exactly two deterministic A4 pages with required source identity and native art',()=>{
  const {entry,html}=fixture();expect(renderPlayWorksheetDocument(entry.spec)).toBe(html)
  expect(html.match(/data-play-worksheet-page="[12]"/g)).toHaveLength(2)
  expect(html).toContain('@page{size:A4');expect(html).toContain('data-play-worksheet-id="sky-things-r1"')
  expect(html).toContain('aria-label="해"');expect(html).toContain('aria-label="달"');expect(html).toContain('aria-label="별"')
  expect(html).not.toContain('<script');expect(html).not.toContain('<img');validatePlayWorksheetHtml(entry,html)
 })
 it('escapes authored titles and rejects unsupported or duplicate semantics',()=>{
  const {entry}=fixture();expect(renderPlayWorksheetDocument({...entry.spec,title:'<img onerror="x">'})).toContain('&lt;img onerror=&quot;x&quot;&gt;')
  expect(()=>renderPlayWorksheetDocument({...entry.spec,matchWords:['sun','sun','moon']})).toThrow('unique')
  expect(()=>renderPlayWorksheetDocument({...entry.spec,words:['sun','moon','dog'] as never})).toThrow('supports')
 })
 it('uses ordered source course IDs/revisions, quiz identity/revision and unit words in the source fingerprint',()=>{
  const current=playWorksheetUnitRevision(unit,courses,quiz)
  expect(playWorksheetUnitRevision(unit,[...courses].reverse(),quiz)).toBe(current)
  expect(playWorksheetUnitRevision({...unit,courseIds:[...unit.courseIds].reverse()},courses,quiz)).not.toBe(current)
  expect(playWorksheetUnitRevision(unit,[courses[0],{...courses[1],revision:'3'}],quiz)).not.toBe(current)
  expect(playWorksheetUnitRevision(unit,courses,{...quiz,revision:'4'})).not.toBe(current)
  expect(playWorksheetUnitRevision({...unit,wordIds:['moon','sun','star']},courses,quiz)).not.toBe(current)
  expect(()=>playWorksheetUnitRevision(unit,[courses[0]],quiz)).toThrow('missing')
 })
 it('requires genuine independent model/hash/check bindings and a parent guide',()=>{
  const {entry}=fixture();expect(validatePlayWorksheetEntry(entry)).toEqual(entry)
  expect(()=>validatePlayWorksheetEntry({...entry,review:null})).toThrow('review')
  expect(()=>validatePlayWorksheetEntry({...entry,review:{...entry.review,reviewerId:entry.review.producerId}})).toThrow('review')
  expect(()=>validatePlayWorksheetEntry({...entry,review:{...entry.review,htmlSha256:'0'.repeat(64)}})).toThrow('review')
  expect(()=>validatePlayWorksheetEntry({...entry,review:{...entry.review,checks:{...entry.review.checks,print_layout:false}}})).toThrow('review')
  for(const notes of ['broken ??? unreadable review evidence','broken \uFFFD unreadable review evidence'])expect(()=>validatePlayWorksheetEntry({...entry,review:{...entry.review,notes}})).toThrow('review')
  expect(()=>validatePlayWorksheetEntry({...entry,parentGuide:''})).toThrow('guide')
  expect(()=>validatePlayWorksheetEntry({...entry,parentGuide:entry.parentGuide.replace('sun–해','sun–달')})).toThrow('guide')
  expect(playWorksheetParentGuide({...entry.spec,traceWords:['star','moon']})).toContain('star, moon')
  expect(playWorksheetParentGuide({...entry.spec,traceWords:['star','moon']})).not.toBe(entry.parentGuide)
 })
 it('does not trust changed HTML even when a caller replaces all claimed file hashes',()=>{
  const {entry,html}=fixture();const changed=html.replace('낱말과 그림을','잘못된 그림을')
  expect(()=>validatePlayWorksheetHtml(entry,changed)).toThrow('bytes')
  const changedEntry={...entry,htmlSha256:worksheetHash(changed),review:{...entry.review,htmlSha256:worksheetHash(changed)}}
  expect(()=>validatePlayWorksheetHtml(changedEntry,changed)).toThrow('bytes')
 })
 it('rejects every traversal, external, nested or query artifact path',()=>{
  for(const path of ['/worksheets/everyen-play/../private.html','https://example.com/a.html','/worksheets/everyen-play/a/b.html','/worksheets/everyen-play/a.html?x','/worksheets/everyen-play/a.HTML','/worksheets/everyen-play/%2e.html'])expect(isPlayWorksheetHtmlPath(path)).toBe(false)
  expect(isPlayWorksheetHtmlPath('/worksheets/everyen-play/sky-things-r1.html')).toBe(true)
 })
 it('parses only nonempty bounded manifests and rejects duplicate identities',()=>{
  const {entry}=fixture();expect(parsePlayWorksheetEntries({playWorksheet:{schemaVersion:1,units:[entry]}})).toHaveLength(1)
  expect(()=>parsePlayWorksheetEntries({playWorksheet:{schemaVersion:1,units:[]}})).toThrow('missing')
  expect(()=>parsePlayWorksheetEntries({playWorksheet:{schemaVersion:1,units:[entry,entry]}})).toThrow('Duplicate')
 })
 it('uses worksheet proof in the existing press gate without inventing adult question/persona totals',()=>{
  const {entry}=fixture(),colophon={playWorksheet:{schemaVersion:1,units:[entry]}}
  const base={series:'everyen-play',band:0,items:0,missingExplanations:0,personaBlocked:null,autoPassed:1,autoTotal:1,brandCurrent:true,hasContents:true,publishStatus:null}
  expect(judgePressGate(base).approvable).toBe(false)
  expect(judgePressGate({...base,worksheet:{...playWorksheetAdmission(colophon),failedChecks:[]}}).approvable).toBe(true)
  expect(judgePressGate({...base,worksheet:playWorksheetAdmission({})}).approvable).toBe(false)
  expect(judgePressGate({...base,worksheet:{valid:true,issues:[]},brandCurrent:false}).approvable).toBe(false)
  for (const failedChecks of [undefined,null,{},['printing'],[false],'[]']) expect(judgePressGate({...base,worksheet:{valid:true,issues:[],failedChecks}}).approvable).toBe(false)
  for (const [autoPassed,autoTotal] of [[0,0],[0,1],[2,1],[1,NaN],[0.5,1]]) expect(judgePressGate({...base,autoPassed,autoTotal,worksheet:{valid:true,issues:[],failedChecks:[]}}).approvable).toBe(false)
  expect(judgePressGate({...base,band:1,worksheet:{valid:true,issues:[],failedChecks:[]}}).approvable).toBe(false)
 })
})
