-- scripts/kids/expansion/checkpoints.sql
-- Run before only immediately before the three approved migrations.
select record_db_health_checkpoint('play-expansion-20261208','before','Approved Play bundle schema, 41 NULL-only V0 reviews, original 30-unit publication');
-- Run after only immediately after those migrations finish.
select record_db_health_checkpoint('play-expansion-20261208','after','Play expansion migrations applied; learner receipts and existing safety decisions preserved');
select * from db_health_checkpoint_diff('play-expansion-20261208');
