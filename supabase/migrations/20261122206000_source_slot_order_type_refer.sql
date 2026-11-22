-- supabase/migrations/20261122206000_source_slot_order_type_refer.sql
-- source_slot_order.type CHECK 에 refer(지칭) 를 더한다 — 같은 이름의 CHECK 를 새 목록으로 바꿔 끼운다(기존 16개 값 그대로 · 기존 행 모두 통과).

alter table public.source_slot_order drop constraint if exists source_slot_order_type_check;
alter table public.source_slot_order add constraint source_slot_order_type_check check (type in (
  'topic', 'main_point', 'claim', 'title', 'summary', 'blank', 'implication', 'content_match',
  'vocab_choice', 'grammar_choice', 'irrelevant', 'order_choice', 'insert', 'long_reference', 'purpose', 'mood',
  'refer'));
