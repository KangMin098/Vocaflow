-- scripts/textbook/bank-grade-direct-smoke.sql
--
-- bank_grade_item 의 직접 채점(20261117173000 · S32) 시험 — **끝에 일부러 예외를 던져 모두 되돌린다**(개발 DB 에 아무것도 남지 않는다).
-- 대기 글에서 나온 은행 문항(원장 길 · 실행 s31-20261117 의 품목)을 쓴다. 결과는 예외 메시지 「RESULT: …」 한 줄. 기대값:
--   source_gradeable=false draft=refused(Lesson not available) graded_correct=true correct_leaks_answer=false
--   graded_wrong=false wrong_shows_answer=true attempts=2 csat_attempts=2 bad_choice=refused(Bad choice)
--   not_in_lesson=refused(Item not in lesson) held_in_lesson=refused(Item not in bank) no_bank_row=refused
--   old_path=refused(Source is unavailable for practice) changed=refused(Item not in bank) anon=refused(Forbidden)
-- 뜻: 이 길은 「열린 품목의 그 꼭지에 실린 · 지금 판의 은행 문항」 에만 열린다. 은행 밖 문항 id 로는 열리지 않고,
--     grade_dcp_item(다른 길이 함께 쓰는 채점)은 그대로 원천 관문에 막힌다.
-- 실행: Supabase SQL(개발 DB)에 그대로 붙여 넣는다.

do $t$
declare r text := ''; u1 uuid; pid uuid; ls uuid; ls2 uuid; it1 uuid; it2 uuid; other uuid; held uuid; outsider uuid; g jsonb; n int; ans int;
begin
  select id into u1 from auth.users order by created_at limit 1;
  select p.id into pid from bank_product p where p.run_id = 's31-20261117' order by p.created_at limit 1;
  select l.id into ls from bank_lesson l join bank_unit u on u.id = l.unit_id where u.product_id = pid order by u.no, l.no limit 1;
  select l.id into ls2 from bank_lesson l join bank_unit u on u.id = l.unit_id where u.product_id = pid order by u.no desc, l.no desc limit 1;
  select item_id into it1 from bank_lesson_item where lesson_id = ls and pos = 1;
  select item_id into it2 from bank_lesson_item where lesson_id = ls and pos = 2;
  select item_id into other from bank_lesson_item where lesson_id = ls2 and pos = 1;
  select item_id into held from bank_item where run_id = 's31-20261117' and state in ('held', 'rejected') order by item_id limit 1;
  -- 은행에 행이 아예 없는 문항(옛 문항)
  select i.id into outsider from csat_dcp_items i where i.type = 'topic' and i.kind = 'article' and not exists (select 1 from bank_item b where b.item_id = i.id) order by i.id limit 1;
  r := r || ' source_gradeable=' || (select csat_source_is_gradeable(ref_id) from csat_dcp_items where id = it1);

  perform set_config('request.jwt.claims', json_build_object('sub', u1, 'role', 'authenticated')::text, true);
  update bank_product set state = 'draft', opened_at = null where id = pid;
  begin perform bank_grade_item(ls, it1, '{"choice":"1"}'); r := r || ' draft=ALLOWED'; exception when others then r := r || ' draft=refused(' || sqlerrm || ')'; end;
  update bank_product set state = 'open', opened_at = now() where id = pid;

  select (answer_key->>'answer')::int into ans from csat_dcp_items where id = it1;
  g := bank_grade_item(ls, it1, jsonb_build_object('choice', ans::text));
  r := r || ' graded_correct=' || (g->>'correct') || ' correct_leaks_answer=' || ((g->'answer_key') ? 'answer');
  select (answer_key->>'answer')::int into ans from csat_dcp_items where id = it2;
  g := bank_grade_item(ls, it2, jsonb_build_object('choice', ((ans % 5) + 1)::text));
  r := r || ' graded_wrong=' || (g->>'correct') || ' wrong_shows_answer=' || ((g->'answer_key') ? 'answer');
  select count(*) into n from bank_attempt where user_id = u1 and lesson_id = ls and item_id in (it1, it2); r := r || ' attempts=' || n;
  select count(*) into n from csat_item_attempts a join bank_attempt b on b.csat_attempt_id = a.id where b.user_id = u1 and b.lesson_id = ls and b.item_id in (it1, it2) and a.item_role = 'practice'; r := r || ' csat_attempts=' || n;
  begin perform bank_grade_item(ls, it1, '{"choice":"9"}'); r := r || ' bad_choice=ALLOWED'; exception when others then r := r || ' bad_choice=refused(' || sqlerrm || ')'; end;

  begin perform bank_grade_item(ls, other, '{"choice":"1"}'); r := r || ' not_in_lesson=ALLOWED'; exception when others then r := r || ' not_in_lesson=refused(' || sqlerrm || ')'; end;
  -- 은행에 못 든 문항(held · rejected)을 꼭지 차례에 억지로 넣어도 채점은 열리지 않는다
  insert into bank_lesson_item(lesson_id, pos, item_id, item_digest) values (ls, 9, held, repeat('0', 64));
  begin perform bank_grade_item(ls, held, '{"choice":"1"}'); r := r || ' held_in_lesson=ALLOWED'; exception when others then r := r || ' held_in_lesson=refused(' || sqlerrm || ')'; end;
  -- 은행에 행이 없는 문항 id 는 꼭지 차례에 넣을 수조차 없거나(외래 키), 넣어져도 거절된다
  begin
    insert into bank_lesson_item(lesson_id, pos, item_id, item_digest) values (ls, 8, outsider, repeat('0', 64));
    perform bank_grade_item(ls, outsider, '{"choice":"1"}'); r := r || ' no_bank_row=ALLOWED';
  exception when others then r := r || ' no_bank_row=refused'; end;
  -- 다른 길이 함께 쓰는 채점은 그대로 원천 관문에 막힌다
  begin perform grade_dcp_item(it1, '{"choice":"1"}'); r := r || ' old_path=ALLOWED'; exception when others then r := r || ' old_path=refused(' || sqlerrm || ')'; end;

  update csat_dcp_items set answer_key = answer_key || '{"x":1}' where id = it1;
  begin perform bank_grade_item(ls, it1, '{"choice":"1"}'); r := r || ' changed=ALLOWED'; exception when others then r := r || ' changed=refused(' || sqlerrm || ')'; end;
  perform set_config('request.jwt.claims', '', true);
  begin perform bank_grade_item(ls, it2, '{"choice":"1"}'); r := r || ' anon=ALLOWED'; exception when others then r := r || ' anon=refused(' || sqlerrm || ')'; end;
  raise exception 'RESULT:%', r;
end $t$;
