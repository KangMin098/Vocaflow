-- 되돌리기: 20261116150300_bank_attempt_functions.sql
-- 주의: bank_attempt · bank_lesson_progress 의 행이 함께 사라진다(csat_item_attempts 의 행은 남는다).
drop function if exists public.bank_progress(uuid);
drop function if exists public.bank_lesson_finish(uuid, boolean);
drop function if exists public.bank_lesson_start(uuid);
drop function if exists public.bank_grade_item(uuid, uuid, jsonb);
drop function if exists public.bank_lesson_items(uuid);
drop function if exists public.bank_product_outline(uuid);
drop function if exists public.bank_products_for(text, text, text[]);
drop function if exists public.bank_lesson_open(uuid);
drop table if exists public.bank_lesson_progress;
drop table if exists public.bank_attempt;
