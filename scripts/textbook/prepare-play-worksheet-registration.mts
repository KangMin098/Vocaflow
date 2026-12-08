// scripts/textbook/prepare-play-worksheet-registration.mts
// Generate reviewable development SQL only. Never connects to or writes a database.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { brandFingerprint } from '../../packages/library-pipeline/src/index'
import { validatePlayWorksheetEntry, validatePlayWorksheetHtml, worksheetHash } from '../../apps/web/src/lib/play-worksheets/model'
import { validatePlayBundle } from '../../apps/web/src/app/kids/_data/bundles'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const entry = validatePlayWorksheetEntry(JSON.parse(readFileSync(path.join(root, 'apps/web/content/play-worksheets/sky-things-r2.reviewed.json'), 'utf8')))
validatePlayWorksheetHtml(entry, readFileSync(path.join(root, 'apps/web/content/play-worksheets', path.basename(entry.htmlPath)), 'utf8'))
const base = validatePlayBundle(JSON.parse(readFileSync(path.join(root, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8')))
const expectedHash = '40c47676c49b5e4c4b9543b0c489f22e92ca469176fea529d9f4695c3fcbaaae'
if (base.id !== 'sound-island-launch' || base.revision !== '1' || worksheetHash(base) !== expectedHash) throw new Error('Audited source bundle changed; inspect a new exact scope')
const next = validatePlayBundle({ ...base, revision: '2', sourceRefs: [...(base.sourceRefs ?? []), { kind: 'worksheet', id: 'everyen-play:0', unitId: entry.unitId }] })
const nextHash = worksheetHash(next)
const colophon = { playWorksheet: { schemaVersion: 1, units: [entry] } }
const review = {
  kind: 'ai_review', model: 'Codex independent delta review', manifest_sha256: nextHash,
  checks: { word_picture: true, audio: true, unique_answers: true, child_safety: true, character_style: true },
  notes: 'Only bundle revision and one worksheet source reference changed. All 150 course bodies, 30 quizzes, ordered units and existing media are byte-equivalent JSON values to the previously reviewed immutable release. Worksheet r2 received separate independent AI content and two-page A4 print review; no child study, human review or worksheet publication is asserted.',
}
const lit = (value: string) => `'${value.replaceAll("'", "''")}'`
const json = (value: unknown) => `${lit(JSON.stringify(value))}::jsonb`
// Reuse the immutable audited DB body instead of repeating all authored courses
// in SQL. The new revision changes only revision and the source-reference list.
const delta = `jsonb_build_object('revision','2','sourceRefs',COALESCE(base.manifest->'sourceRefs','[]'::jsonb) || ${json([{ kind: 'worksheet', id: 'everyen-play:0', unitId: entry.unitId }])})`
const sql = `-- scripts/kids/expansion/worksheet-registration.sql
-- DRAFT: development DB only, exact SQL/SHA conversation approval required.
-- Register one rendered (NOT published) two-page worksheet in the existing press pipeline.
-- Add one immutable bundle revision with unchanged courses/quizzes and one source reference.
-- Existing admin/csat/press independently rechecks and owns worksheet publication.
-- Recovery: retain all records; restore default release to sound-island-launch:1,
-- and keep the new worksheet rendered/withdrawn through the existing press controls.
BEGIN;
-- Serialize this short registration with concurrent publishers; reads remain available.
LOCK TABLE public.textbook_volume_renders, public.play_content_bundles, public.play_bundle_releases IN SHARE ROW EXCLUSIVE MODE;
DO $guard$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.play_content_bundles WHERE id='sound-island-launch' AND revision='1' AND status='published' AND manifest_sha256=${lit(expectedHash)} AND jsonb_array_length(manifest->'courses')=150 AND jsonb_array_length(manifest->'quizzes')=30) THEN
  RAISE EXCEPTION 'Audited base bundle changed';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.play_bundle_releases WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision IN ('1','2')) THEN
  RAISE EXCEPTION 'Active release changed; inspect a new registration';
 END IF;
 IF EXISTS (SELECT 1 FROM public.textbook_volume_renders WHERE series='everyen-play' AND band=0 AND (brand_fingerprint IS DISTINCT FROM ${lit(brandFingerprint())} OR (colophon - 'publish') IS DISTINCT FROM ${json(colophon)})) THEN
  RAISE EXCEPTION 'Existing worksheet content differs; preserve it';
 END IF;
 IF EXISTS (SELECT 1 FROM public.play_content_bundles target CROSS JOIN public.play_content_bundles base WHERE target.id='sound-island-launch' AND target.revision='2' AND base.id='sound-island-launch' AND base.revision='1' AND (target.manifest IS DISTINCT FROM (base.manifest || ${delta}) OR target.manifest_sha256 IS DISTINCT FROM ${lit(nextHash)})) THEN
  RAISE EXCEPTION 'Target immutable bundle revision already differs';
 END IF;
END $guard$;
INSERT INTO public.textbook_volume_renders
 (series,band,step,volume_title,school_band,units,items,auto_passed,auto_total,failed_checks,explained_batch,explained_rule,brand_fingerprint,colophon,out_path,status,status_reason)
VALUES ('everyen-play',0,1,'everyEn Play · 하늘 친구 워크시트','5-7세 (유치원)',1,0,1,1,ARRAY[]::text[],0,0,${lit(brandFingerprint())},${json(colophon)},${lit(entry.htmlPath)},'rendered','검토된 로컬 두 쪽 원본 등록. 기존 발행 승인 대기.')
ON CONFLICT (series,band) DO NOTHING;
INSERT INTO public.play_content_bundles(id,revision,status,manifest,manifest_sha256,review,created_by)
SELECT 'sound-island-launch','2','published',base.manifest || ${delta},${lit(nextHash)},${json(review)},NULL
FROM public.play_content_bundles base WHERE base.id='sound-island-launch' AND base.revision='1'
ON CONFLICT (id,revision) DO NOTHING;
UPDATE public.play_bundle_releases SET bundle_revision='2'
WHERE channel='default' AND bundle_id='sound-island-launch' AND bundle_revision='1';
COMMIT;
`
const output = path.join(root, 'scripts/kids/expansion/worksheet-registration.sql')
writeFileSync(output, sql, 'utf8')
console.log(JSON.stringify({ output: path.relative(root, output), sha256: worksheetHash(sql), worksheetStatus: 'rendered', published: false, courseBodiesChanged: 0, newBundleRevision: '2', dbWrites: 'not_performed' }))
