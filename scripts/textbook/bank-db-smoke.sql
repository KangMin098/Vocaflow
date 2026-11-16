-- scripts/textbook/bank-db-smoke.sql
--
-- 은행 학습자 함수의 접근 규칙 시험 — **끝에 일부러 예외를 던져 모두 되돌린다**(개발 DB 에 아무것도 남지 않는다).
-- 결과는 예외 메시지 「RESULT: …」 한 줄로 나온다. 기대값:
--   current1=true products=1 products_other_basis=0 outline_rows=2 lesson_items=1 leak=0 graded_correct=true
--   notInLesson=refused(Item not in lesson) progress done=true correct=1 attempted=1 other_user_done_rows=0
--   other_finish=refused current_after_change=false lesson_items_after_change=0 grade_changed=refused(Item not in bank)
--   products_closed=0 anon=refused
-- 실행: Supabase SQL(개발 DB) 에 그대로 붙여 넣는다. 2026-11-16 S25 에서 위 기대값 그대로 나왔다.

do $t$
declare r text := ''; u1 uuid; u2 uuid; it1 uuid; it2 uuid; art1 uuid; art2 uuid; pid uuid; un uuid; ls uuid; ls2 uuid; g jsonb; n int; ok boolean; ans int;
begin
  select id into u1 from auth.users order by created_at limit 1;
  select id into u2 from auth.users order by created_at desc limit 1;
  select i.id, i.ref_id into it1, art1 from csat_dcp_items i join library_articles a on a.id=i.ref_id where i.type='topic' and a.source='original' and csat_source_is_gradeable(a.id) order by i.id limit 1;
  select i.id, i.ref_id into it2, art2 from csat_dcp_items i join library_articles a on a.id=i.ref_id where i.type='main_point' and a.source='original' and csat_source_is_gradeable(a.id) and i.ref_id<>art1 order by i.id limit 1;
  insert into bank_item(item_id,state,source_article_id,maker_model,maker_session,run_id) values (it1,'candidate',art1,'claude','s-make','TEST'),(it2,'candidate',art2,'claude','s-make','TEST');
  update bank_item b set state='admitted', admitted_at=now(), admitted_digest=bank_item_digest(i.payload,i.answer_key) from csat_dcp_items i where i.id=b.item_id;
  r := r||' current1='||bank_item_is_current(it1);
  insert into bank_product(title,basis,map_task,item_types,units,lessons_per_unit,items_per_lesson,lesson_minutes,passage_band,run_id,state) values ('T','kice3','R3',array['topic','main_point'],1,2,1,8,'in','TEST','open') returning id into pid;
  insert into bank_unit(product_id,no,item_type) values (pid,1,'topic') returning id into un;
  insert into bank_lesson(unit_id,no,est_minutes) values (un,1,8) returning id into ls;
  insert into bank_lesson(unit_id,no,est_minutes) values (un,2,8) returning id into ls2;
  insert into bank_lesson_item(lesson_id,pos,item_id) values (ls,1,it1),(ls2,1,it2);
  perform set_config('request.jwt.claims', json_build_object('sub',u1,'role','authenticated')::text, true);
  select count(*) into n from bank_products_for('kice3','R3',array['topic']); r:=r||' products='||n;
  select count(*) into n from bank_products_for('g1','R3',null); r:=r||' products_other_basis='||n;
  select count(*) into n from bank_product_outline(pid); r:=r||' outline_rows='||n;
  select count(*) into n from bank_lesson_items(ls); r:=r||' lesson_items='||n;
  select count(*) into n from bank_lesson_items(ls) x where x.payload ? 'answer' or x.payload ? 'rationale_ko'; r:=r||' leak='||n;
  perform bank_lesson_start(ls);
  select (answer_key->>'answer')::int into ans from csat_dcp_items where id=it1;
  g := bank_grade_item(ls,it1,jsonb_build_object('choice',ans::text)); r:=r||' graded_correct='||(g->>'correct');
  begin perform bank_grade_item(ls,it2,'{"choice":"1"}'); r:=r||' notInLesson=ALLOWED'; exception when others then r:=r||' notInLesson=refused('||sqlerrm||')'; end;
  perform bank_lesson_finish(ls,true);
  select done, correct, attempted into ok, n, ans from bank_progress(pid) where lesson_id=ls; r:=r||' progress done='||ok||' correct='||n||' attempted='||ans;
  perform set_config('request.jwt.claims', json_build_object('sub',u2,'role','authenticated')::text, true);
  select count(*) into n from bank_progress(pid) where done; r:=r||' other_user_done_rows='||n;
  begin perform bank_lesson_finish(ls); r:=r||' other_finish=ALLOWED'; exception when others then r:=r||' other_finish=refused'; end;
  update csat_dcp_items set answer_key = answer_key || '{"x":1}' where id=it1;
  r:=r||' current_after_change='||bank_item_is_current(it1);
  select count(*) into n from bank_lesson_items(ls); r:=r||' lesson_items_after_change='||n;
  begin perform bank_grade_item(ls,it1,'{"choice":"1"}'); r:=r||' grade_changed=ALLOWED'; exception when others then r:=r||' grade_changed=refused('||sqlerrm||')'; end;
  update bank_product set state='closed' where id=pid;
  select count(*) into n from bank_products_for('kice3','R3',null); r:=r||' products_closed='||n;
  perform set_config('request.jwt.claims', '', true);
  begin perform bank_lesson_items(ls2); r:=r||' anon=ALLOWED'; exception when others then r:=r||' anon=refused'; end;
  raise exception 'RESULT:%', r;
end $t$;
