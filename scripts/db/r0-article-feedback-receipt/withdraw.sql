-- scripts/db/r0-article-feedback-receipt/withdraw.sql — non-deleting access withdrawal for proposal.sql (T-0502). PROPOSAL.
-- REVOKE only: no DROP / TRUNCATE / DELETE / UPDATE. Receipt rows, table, trigger and functions stay; existing receipts are kept.
-- After this, apps fall back to the unchanged submit_article_practice / submit_article_practice_with_goal (no receipt) and old
-- receipts become unreadable through the API (the table already has no API privileges). Removing objects or rows is a separate,
-- explicitly approved destructive change (out of scope).
begin;
revoke all on function public.submit_article_practice_receipted(uuid, uuid, uuid, int, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.submit_article_practice_with_goal_receipted(uuid, uuid, uuid, int, jsonb, uuid, int) from public, anon, authenticated, service_role;
revoke all on function public.get_article_practice_receipt(uuid) from public, anon, authenticated, service_role;
commit;
