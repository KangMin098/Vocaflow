// scripts/textbook/prepare-play-worksheet-batch.mts
// Local proposal/SQL generation only. Applying these bytes requires exact conversation approval.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { brandFingerprint } from '../../packages/library-pipeline/src/index'
import { parsePlayWorksheetEntries, validatePlayWorksheetEntry, validatePlayWorksheetHtml, worksheetHash, playWorksheetUnitRevision } from '../../apps/web/src/lib/play-worksheets/model'
import { validatePlayBundle } from '../../apps/web/src/app/kids/_data/bundles'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),dir=path.join(root,'apps/web/content/play-worksheets'),out=path.join(root,'scripts/kids/expansion')
const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'))
const old=validatePlayWorksheetEntry(read(path.join(dir,'sky-things-r2.reviewed.json')))
const reviewed=read(path.join(dir,'island-one-s1-r2.reviewed.json')),entries=parsePlayWorksheetEntries(reviewed)
const original=validatePlayBundle(read(path.join(out,'island-one.bundle.json')))
if(original.id!=='sound-island-launch'||original.revision!=='1'||worksheetHash(original)!=='40c47676c49b5e4c4b9543b0c489f22e92ca469176fea529d9f4695c3fcbaaae')throw new Error('Audited original bundle changed')
if(entries.length!==30||new Set(entries.map(entry=>entry.unitId)).size!==30||reviewed.bundle.sha256!==worksheetHash(original))throw new Error('Exactly 30 reviewed source units required')
for(const entry of [old,...entries]){
 const unit=original.units.find(unit=>unit.id===entry.unitId),quiz=unit&&original.quizzes.find(quiz=>quiz.id===unit.quizId)
 if(!unit||!quiz||entry.unitRevision!==playWorksheetUnitRevision(unit,original.courses,quiz)||entry.spec.words.some(word=>!unit.wordIds.includes(word)))throw new Error('Reviewed source mismatch')
 validatePlayWorksheetHtml(entry,readFileSync(path.join(dir,path.basename(entry.htmlPath)),'utf8'))
}
const prior=validatePlayBundle({...original,revision:'2',sourceRefs:[{kind:'worksheet',id:'everyen-play:0',unitId:'sky-things'}]})
if(worksheetHash(prior)!=='f6c2a88fcf70f32b29b53619aff5d9696902941a8bc761383d26db3f278100fc')throw new Error('Audited prior release changed')
const next=validatePlayBundle({...prior,revision:'3',sourceRefs:original.units.map(unit=>({kind:'worksheet',id:'everyen-play:0',unitId:unit.id}))})
const oldColophon={playWorksheet:{schemaVersion:1,units:[old]}}
const nextColophon={playWorksheet:{schemaVersion:1,units:entries},playWorksheetHistory:[old]}
const recoveredColophon={playWorksheet:{schemaVersion:1,units:[old]},playWorksheetHistory:entries}
const proposal={priorBundle:{id:prior.id,revision:prior.revision,sha256:worksheetHash(prior)},nextBundle:{id:next.id,revision:next.revision,sha256:worksheetHash(next)},oldColophon,nextColophon,recoveredColophon,brand:brandFingerprint(),units:30,pages:60,courseBodiesChanged:0,worksheetStatus:'rendered',published:false}
const withoutNotes=(value:string)=>worksheetHash(JSON.parse(value,(key,item)=>key==='notes'?'':item))
const save=(name:string,value:string)=>{const file=path.join(out,name);if(existsSync(file)&&readFileSync(file,'utf8')!==value){if(!process.argv.includes('--refresh-review-notes')||!name.endsWith('.json')||withoutNotes(readFileSync(file,'utf8'))!==withoutNotes(value))throw new Error(`Existing proposal differs: ${name}`);writeFileSync(file,value,'utf8')}else if(!existsSync(file))writeFileSync(file,value,{flag:'wx'})}
save('worksheet-batch-proposal.json',JSON.stringify(proposal,null,2)+'\n')
const args=process.argv.slice(2),at=args.indexOf('--delta-review')
if(at<0){console.log(JSON.stringify({status:'proposal',units:30,manifestSha256:proposal.nextBundle.sha256,sqlGenerated:false}));process.exit(0)}
if(!args[at+1]||args[at+1].startsWith('--'))throw new Error('--delta-review <independent.json> required')
const review=read(path.resolve(args[at+1]))
if(review.kind!=='ai_review'||review.model!=='codex'||review.producerId!=='/root'||typeof review.reviewerId!=='string'||!review.reviewerId||review.reviewerId===review.producerId||review.manifest_sha256!==worksheetHash(next)||!review.checks||['word_picture','audio','unique_answers','child_safety','character_style'].some(key=>review.checks[key]!==true)||typeof review.notes!=='string'||review.notes.length<40)throw new Error('Independent bundle delta review required')
const lit=(value:string)=>`'${value.replaceAll("'","''")}'`,json=(value:unknown)=>`${lit(JSON.stringify(value))}::jsonb`
const priorHash=lit(worksheetHash(prior)),nextHash=lit(worksheetHash(next)),brand=lit(brandFingerprint())
const delta=`jsonb_build_object('revision','3','sourceRefs',${json(next.sourceRefs)})`
const rowGuard=`series='everyen-play' AND band=0 AND status='rendered' AND step=1 AND items=0 AND auto_passed=1 AND auto_total=1 AND failed_checks=ARRAY[]::text[] AND brand_fingerprint=${brand} AND ((colophon IN (${json(oldColophon)},${json(recoveredColophon)}) AND units=1 AND volume_title='everyEn Play · 하늘 친구 워크시트' AND out_path=${lit(old.htmlPath)} AND EXISTS(SELECT 1 FROM public.play_bundle_releases WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision='2')) OR (colophon=${json(nextColophon)} AND units=30 AND volume_title='everyEn Play · 소리 섬 워크시트 30유닛' AND out_path=${lit(entries[0].htmlPath)} AND EXISTS(SELECT 1 FROM public.play_bundle_releases WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision='3')))`
const guards=`
 IF NOT EXISTS (SELECT 1 FROM public.play_content_bundles WHERE id='sound-island-launch' AND revision='2' AND status='published' AND manifest_sha256=${priorHash} AND jsonb_array_length(manifest->'courses')=150 AND jsonb_array_length(manifest->'quizzes')=30) THEN RAISE EXCEPTION 'Audited prior release unavailable'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.play_bundle_releases WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision IN ('2','3')) THEN RAISE EXCEPTION 'Active release changed'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.textbook_volume_renders WHERE ${rowGuard}) THEN RAISE EXCEPTION 'Worksheet source changed or already published; preserve it'; END IF;
 IF EXISTS (SELECT 1 FROM public.play_content_bundles target CROSS JOIN public.play_content_bundles base WHERE target.id='sound-island-launch' AND target.revision='3' AND base.id='sound-island-launch' AND base.revision='2' AND (target.status IS DISTINCT FROM 'published' OR target.manifest IS DISTINCT FROM (base.manifest || ${delta}) OR target.manifest_sha256 IS DISTINCT FROM ${nextHash} OR target.review IS DISTINCT FROM ${json(review)})) THEN RAISE EXCEPTION 'Immutable target revision differs'; END IF;`
const prefix=`BEGIN;
LOCK TABLE public.textbook_volume_renders, public.play_content_bundles, public.play_bundle_releases IN SHARE ROW EXCLUSIVE MODE;
DO $guard$ BEGIN ${guards}
END $guard$;
`
const sql=`-- scripts/kids/expansion/worksheet-batch-registration.sql
-- DRAFT. Development DB only, exact SQL/SHA conversation approval required.
-- Register 30 AI-reviewed sheets as rendered; preserve the prior sheet in history.
-- Course/quiz/unit bodies and learner records unchanged. No worksheet publication.
${prefix}
UPDATE public.textbook_volume_renders SET colophon=${json(nextColophon)},units=30,volume_title='everyEn Play · 소리 섬 워크시트 30유닛',out_path=${lit(entries[0].htmlPath)},status_reason='30유닛 독립 AI 내용·인쇄 검수 원본 등록. 기존 공장 발행 승인 대기.'
WHERE series='everyen-play' AND band=0 AND colophon IN (${json(oldColophon)},${json(recoveredColophon)});
INSERT INTO public.play_content_bundles(id,revision,status,manifest,manifest_sha256,review,created_by)
SELECT 'sound-island-launch','3','published',base.manifest || ${delta},${nextHash},${json(review)},NULL FROM public.play_content_bundles base WHERE base.id='sound-island-launch' AND base.revision='2'
ON CONFLICT (id,revision) DO NOTHING;
UPDATE public.play_bundle_releases SET bundle_revision='3' WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision='2';
COMMIT;
`
const rollback=`-- scripts/kids/expansion/worksheet-batch-registration-rollback.sql
-- Exact approval required. Restore prior active metadata/reference without deleting records.
-- Refuse recovery after separate worksheet publication or any unrelated source change.
${prefix}
UPDATE public.textbook_volume_renders SET colophon=${json(recoveredColophon)},units=1,volume_title='everyEn Play · 하늘 친구 워크시트',out_path=${lit(old.htmlPath)},status_reason='검토된 로컬 두 쪽 원본 등록. 기존 발행 승인 대기.' WHERE series='everyen-play' AND band=0 AND colophon=${json(nextColophon)};
UPDATE public.play_bundle_releases SET bundle_revision='2' WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision='3';
COMMIT;
`
save('worksheet-batch-registration.sql',sql);save('worksheet-batch-registration-rollback.sql',rollback)
console.log(JSON.stringify({status:'sql-proposal',registrationSha256:worksheetHash(sql),rollbackSha256:worksheetHash(rollback),dbWrites:'not_performed'}))
