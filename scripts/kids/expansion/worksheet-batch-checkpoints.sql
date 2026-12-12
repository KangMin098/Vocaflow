-- scripts/kids/expansion/worksheet-batch-checkpoints.sql
-- Development-only approval scope: execute before immediately before registration;
-- execute after/diff immediately after registration or approved recovery.
-- These functions add checkpoint observations; they do not change learning records.
select record_db_health_checkpoint('play-worksheets-s1-r2-20261208','before','Register 30 AI-reviewed worksheet artifacts as rendered; preserve prior artifact and learning records');
select record_db_health_checkpoint('play-worksheets-s1-r2-20261208','after','Worksheet registration finished; course and quiz bodies unchanged; worksheet publication remains separate');
select * from db_health_checkpoint_diff('play-worksheets-s1-r2-20261208');
-- Read before and after as well; compare full receipt contents, not only counts.
select 'progress' as kind,count(*) as rows,md5(coalesce(string_agg(to_jsonb(p)::text,'|' order by child_id::text,ordinal),'')) as content_md5 from public.kids_curriculum_progress p
union all
select 'quiz',count(*),md5(coalesce(string_agg(to_jsonb(q)::text,'|' order by id::text),'')) from public.kids_curriculum_quiz_receipts q;
