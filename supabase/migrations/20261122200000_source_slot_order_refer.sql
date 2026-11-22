-- supabase/migrations/20261122200000_source_slot_order_refer.sql
-- 원천 자리표 집필 주문이 짧은 글 지칭(refer)도 받게 한다 — csat_dcp_items · bank_grade_item 은 이미 refer 를 받는다(20261121230000_bank_refer).
alter table public.source_slot_order drop constraint source_slot_order_type_check;
alter table public.source_slot_order add constraint source_slot_order_type_check check (type = any (array['topic','main_point','claim','title','summary','blank','implication','content_match','vocab_choice','grammar_choice','irrelevant','order_choice','insert','long_reference','refer','purpose','mood']::text[]));
