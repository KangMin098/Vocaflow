-- scripts/lcp/sourcing/runs/20261213-asb-nc-fix/fix.sql
-- ASB catalog: the back cover reads "Attribution-Non Commercial 3.0", but the harvester regex (/non-?commercial/)
-- missed the spaced form and stored these rows as CC BY 3.0 with rights verdict pass. 43 rows → reject.
-- Evidence: curation_meta.license_evidence (raw back-cover line, stored by the harvester). Row list: rows.tsv.
-- Keys changed (jsonb_set only, rest of curation_meta untouched):
--   curation_meta.rights.verdict  'pass' → 'reject'
--   curation_meta.rights.reasons  one reason appended (all 43 rows currently have [])
-- curation_meta.license label ("CC BY 3.0") is NOT changed here.
-- Expected: UPDATE 43. No library_books rows reference these source_ids (checked 2026-12-13).
begin;

update library_seed_catalog
set curation_meta = jsonb_set(
      jsonb_set(curation_meta, '{rights,verdict}', '"reject"'::jsonb),
      '{rights,reasons}',
      coalesce(curation_meta->'rights'->'reasons', '[]'::jsonb)
        || '["license: back cover says Attribution-Non Commercial 3.0 (CC BY-NC); harvester misread spaced NC as CC BY (fix 2026-12-13)"]'::jsonb)
where source = 'african_storybook'
  and curation_meta->'rights'->>'verdict' = 'pass'
  and (curation_meta->>'license_evidence') ~* 'non[[:space:]-]*commercial'
  and source_id in (
    '1221','1239','1746','1785','1787','1788','1789','1790','1792','1794',
    '1795','1798','1800','1825','1861','2131','2188','2257','2269','2631',
    '2707','2795','2839','2884','2896','3028','3044','3060','3072','5283',
    '5303','9680','15270','16393','21389','32478','32565','32572','32577','32582',
    '32608','32614','32620'
  );

-- Check: expect rejected_nc = 43, still_pass_nc = 0
select
  count(*) filter (where curation_meta->'rights'->>'verdict' = 'reject') as rejected_nc,
  count(*) filter (where curation_meta->'rights'->>'verdict' = 'pass')   as still_pass_nc
from library_seed_catalog
where source = 'african_storybook'
  and (curation_meta->>'license_evidence') ~* 'non[[:space:]-]*commercial';

commit;
