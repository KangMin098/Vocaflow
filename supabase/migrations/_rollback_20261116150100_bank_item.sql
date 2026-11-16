-- 되돌리기: 20261116150100_bank_item.sql (③ · ④ 를 먼저 되돌린 뒤)
drop function if exists public.bank_item_is_current(uuid);
drop table if exists public.bank_item;
drop function if exists public.bank_item_digest(jsonb, jsonb);
