// apps/web/src/app/kids/_data/__tests__/expansion-sql.test.ts
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {describe,it,expect} from 'vitest'
const sql=readFileSync(resolve(process.cwd(),'../../supabase/migrations/20261208090000_play_expansion.sql'),'utf8')
describe('Play expansion SQL static safety contract',()=>{
 it('keeps raw authored quiz keys unavailable to authenticated PostgREST',()=>{expect(sql).toContain('REVOKE ALL ON public.play_content_bundles,public.play_bundle_releases FROM PUBLIC,anon,authenticated');expect(sql).not.toMatch(/GRANT SELECT ON public\.play_content_bundles.*TO authenticated/);expect(sql).toContain('Published Play revisions are immutable')})
 it('preserves existing progress identities and raw records',()=>{expect(sql).not.toMatch(/\b(?:DELETE FROM|DROP TABLE|TRUNCATE)\b/);expect(sql).toContain('ADD COLUMN activity_count');expect(sql).toContain('activity_index=activity_count');expect(sql).not.toContain('UPDATE public.kids_curriculum_progress SET')})
 it('requires ownership, one child lock, immutable responses and DB-side quiz grading',()=>{expect(sql).toContain('guardian_id = p_guardian FOR UPDATE');expect(sql).toContain('Server grade mismatch');expect(sql).toContain('Immutable assessment conflict');expect(sql).toContain('Started revision is immutable');expect(sql).toContain('One course per KST day')})
 it('gates publication on exact reviewed and two-direction preview hash',()=>{expect(sql).toContain("draft.preview->>'landscape' IS DISTINCT FROM 'true'");expect(sql).toContain("draft.preview->>'portrait' IS DISTINCT FROM 'true'");expect(sql).toContain("draft.manifest_sha256 IS DISTINCT FROM draft.review->>'manifest_sha256'");expect(sql).toContain('Existing course positions must survive')})
 it('uses actual user_profiles identity and server-only writes',()=>{expect(sql).toContain('user_id=p_actor');expect(sql).not.toMatch(/GRANT (?:INSERT|UPDATE|DELETE).*TO authenticated/);expect(sql).toContain('Level promotion assessment required');expect(sql).not.toMatch(/INSERT INTO public\.(?:word_mastery|fsrs|learning_records)/)})
})
