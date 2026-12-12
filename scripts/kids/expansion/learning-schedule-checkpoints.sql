-- scripts/kids/expansion/learning-schedule-checkpoints.sql
-- Apply only within the approved guardian-schedule development DB change.
select record_db_health_checkpoint('play-learning-schedule-20261208','before','Approved guardian weekdays and optional same-day preference window; preserve learning receipts and room settings');
-- Run immediately after the approved migration, not before it.
select record_db_health_checkpoint('play-learning-schedule-20261208','after','Guardian preference columns and service-only writer applied; existing settings and learner receipts retained');
select * from db_health_checkpoint_diff('play-learning-schedule-20261208');
