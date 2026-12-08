-- scripts/kids/expansion/worksheet-publication-checkpoints.sql
-- Execute before immediately before approved migration; after/diff after acceptance.
select record_db_health_checkpoint('play-worksheet-publication-20261208','before','Install service-only atomic publication; retry the approved existing admin action once');
select record_db_health_checkpoint('play-worksheet-publication-20261208','after','Atomic publication and normal guardian delivery checked; existing failed-attempt approval retained');
select * from db_health_checkpoint_diff('play-worksheet-publication-20261208');
