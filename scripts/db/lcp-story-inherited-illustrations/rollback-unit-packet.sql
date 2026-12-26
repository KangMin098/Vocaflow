-- scripts/db/lcp-story-inherited-illustrations/rollback-unit-packet.sql
-- Restore the previous web reader first. Keep private helpers inaccessible.
set local lock_timeout='3s';
revoke execute on function public.story_reader_unit_packet(text,integer) from authenticated;
