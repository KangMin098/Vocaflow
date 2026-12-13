-- scripts/lcp/sourcing/runs/20261213-asb-nc-fix/revert.sql
-- Undo fix.sql: rights.verdict 'reject' → 'pass' and remove only the reason fix.sql appended.
begin;

update library_seed_catalog
set curation_meta = jsonb_set(
      jsonb_set(curation_meta, '{rights,verdict}', '"pass"'::jsonb),
      '{rights,reasons}',
      coalesce(
        (select jsonb_agg(e) from jsonb_array_elements(curation_meta->'rights'->'reasons') e
          where e <> '"license: back cover says Attribution-Non Commercial 3.0 (CC BY-NC); harvester misread spaced NC as CC BY (fix 2026-12-13)"'::jsonb),
        '[]'::jsonb))
where source = 'african_storybook'
  and curation_meta->'rights'->>'verdict' = 'reject'
  and curation_meta->'rights'->'reasons' ? 'license: back cover says Attribution-Non Commercial 3.0 (CC BY-NC); harvester misread spaced NC as CC BY (fix 2026-12-13)'
  and source_id in (
    '1221','1239','1746','1785','1787','1788','1789','1790','1792','1794',
    '1795','1798','1800','1825','1861','2131','2188','2257','2269','2631',
    '2707','2795','2839','2884','2896','3028','3044','3060','3072','5283',
    '5303','9680','15270','16393','21389','32478','32565','32572','32577','32582',
    '32608','32614','32620'
  );

commit;
