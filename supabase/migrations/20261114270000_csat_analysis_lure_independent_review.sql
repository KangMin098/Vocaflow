-- supabase/migrations/20261114270000_csat_analysis_lure_independent_review.sql
--
-- 끌리는 구절 판본(lure-quote-20261114) 10건 독립 3인 검수 결과 반영(개발 DB · 사용자 지시 2026-11-14).
--   발행 가드 표(csat_analysis_reviews)는 (analysis_id, persona) 가 유일해서 승계 행 옆에 독립 행을 둘 수 없다 →
--   승계 행은 그대로 두고, 독립 재검수를 담는 추가 전용 표 csat_analysis_review_rechecks 를 새로 만든다(서버 전용 · RLS 켬 · 정책 없음).
--   통과 6건(2018#31 · 2022#30 · 2022#33 · 2023#30 · M2106#33 · M2109#30): 승계 행은 그대로 두고 독립 pass 행을 추가한다.
--   불통과 4건(2018#29 · 2020#32 · 2020#42 · M2109#40): 판본을 in_review 로 되돌린다 → 화면은 직전 발행 판본을 읽는다.
--   (탐구 자료 결속 · 구운 자료는 inquiry-rebind-renumber.mjs --revert · 다시 굽기로 함께 되돌린다.)
-- 재실행 안전.
-- 복구:
--   update public.csat_item_analyses set status = 'published', updated_at = now()
--    where source = 'lure-quote-20261114' and item_id in ('2018#29', '2020#32', '2020#42', 'M2109#40') and status = 'in_review';
--   drop table public.csat_analysis_review_rechecks;  (이 마이그레이션이 만든 표 · 다른 행 없음)

create table if not exists public.csat_analysis_review_rechecks (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.csat_item_analyses(id),
  persona text not null check (persona in ('setter', 'analyst', 'tutor')),
  verdict text not null check (verdict in ('pass', 'revise')),
  reason text not null,
  findings jsonb not null default '[]'::jsonb,
  checked jsonb not null default '[]'::jsonb,
  reviewed_at timestamptz not null default now(),
  unique (analysis_id, persona, reason)
);
alter table public.csat_analysis_review_rechecks enable row level security;
comment on table public.csat_analysis_review_rechecks is '발행 뒤 독립 재검수 기록(추가 전용). 발행 가드(csat_analysis_reviews)의 승계 행을 덮지 않고 옆에 남긴다.';

insert into public.csat_analysis_review_rechecks (analysis_id, persona, verdict, reason, findings, checked)
select a.id, v.persona, 'pass', 'lure-quote-independent-20261114', v.findings, v.checked
  from (values
  ('2018#31', 6, 'setter', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","문제 없음. 새 lure_quote(①)가 5번 문장 civilisation 자리로, why_tempting 설명과 맞는다."]'::jsonb, '["문장 6개: 2번 콩고, 3번 Unlike, 6번 By giving 확인","정답 5 일치, 길이 33자"]'::jsonb),
  ('2018#31', 6, 'analyst', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)"]'::jsonb, '["문장 6개: 2번 adaptation, 3번 Unlike, 5번 Kurtz·civilisation, 6번 contemporary 일치.","① lure_quote 1회, why_tempting의 civilisation 유인과 맞음."]'::jsonb),
  ('2018#31', 6, 'tutor', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","lure_quote(5번 문장 civilisation 구절)는 지문 그대로이며, 선지① 낱말이 지문에서 끌어오는 자리로 적절하다. how_to_reject가 5·6번 문장에서 두 낱말이 실제 영화 쪽에 있음을 짚어 거부 근거가 선다.","solve_procedure는 가정법 표지→실제 선택 적기→부정하기 순으로 답을 몰라도 실행 가능하다."]'::jsonb, '["문장 6개를 세어 2·3·5·6번 지칭 확인","answer_locus 인용이 6번 문장 앞부분과 일치"]'::jsonb),
  ('2022#30', 6, 'setter', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","문제 없음. lure_quote가 ④ fewer를 담고 5번 문장에 있다."]'::jsonb, '["문장 6개: 4번 In addition, 5번 잡초 제거 확인","정답 3 일치, 30자"]'::jsonb),
  ('2022#30', 6, 'analyst', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)"]'::jsonb, '["문장 6개: 2번 however, 4번 In addition, 5번 잡초, 6번 however 일치.","④ lure_quote 1회, 정답(③) 근거 아님."]'::jsonb),
  ('2022#30', 6, 'tutor', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","lure_quote(④ fewer 구절)는 5번 문장에 그대로 있고, how_to_reject가 손 노동 부담에 일손 부족이 더해지는 같은 방향임을 정확히 설명한다.","solve_procedure는 남의 견해/반론 구분→나열의 +/− 표시로 답을 몰라도 실행 가능하다."]'::jsonb, '["문장 6개를 세어 1·2·4·5·6번 지칭 확인","answer_locus 인용이 2번 문장과 일치"]'::jsonb),
  ('2022#33', 5, 'setter', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","문제 없음. 새 lure_quote(②)는 빈칸 문장의 자원 이용 대목으로 ''자유로운 이용'' 통념 설명과 맞는다."]'::jsonb, '["문장 6개: 3번 For that reason, 5번 democratic, 6번 devise 확인","정답 5 일치, 29자·한 번 출현"]'::jsonb),
  ('2022#33', 5, 'analyst', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","경미: ② lure_quote ''the use and care of resources''는 why_tempting(commons 통념)과 연결이 약하나 사실 오류는 아님."]'::jsonb, '["문장 6개: 3번 감시·통제, 4번 personal responsibility, 6번 devise regulations 일치.","④ lure_quote 1회, why_tempting과 일치."]'::jsonb),
  ('2022#33', 5, 'tutor', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","선지② lure_quote(2번 문장 ''use and care of resources'')와 선지④ lure_quote(4번 문장 personal responsibility 구절) 모두 지문 그대로이며 각 why_tempting과 맞물린다. how_to_reject의 문장 3·6 지칭도 정확하다.","solve_procedure는 For that reason 인과·마지막 두 문장 동사구 대조로 답을 몰라도 실행 가능하다."]'::jsonb, '["문장 6개를 세어 3·4·5·6번 지칭 확인","두 lure_quote 지문 일치 확인"]'::jsonb),
  ('2023#30', 6, 'setter', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","문제 없음. lure_quote가 ④ adapt를 담고 9번 문장에 있다."]'::jsonb, '["문장 11개 직접 셈: 7·8번 대비, 9번 진술, 11번 the longer 확인","정답 5 일치, 겹침 없음"]'::jsonb),
  ('2023#30', 6, 'analyst', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)"]'::jsonb, '["문장 11개: 3·4번 대비, 7·8번 사람/기술 대비, 9번 adapt, 11번 maintain 일치.","④ lure_quote(원문자 포함) 1회 일치."]'::jsonb),
  ('2023#30', 6, 'tutor', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","lure_quote는 원형 숫자 ④까지 포함해 9번 문장 그대로이고, how_to_reject의 7·8번 대비(사람 불변/기술 변화) 근거가 정확하다.","3단계 on_fail에 ''delay를 넣어 읽고''가 정답 교정어를 미리 준다는 점은 사소한 누설이나 본 단계는 the longer 구문 논리로 실행 가능하다."]'::jsonb, '["문장 11개를 세어 2·7·8·9·11번 지칭 확인","answer_locus 인용이 11번 문장 앞부분과 일치"]'::jsonb),
  ('M2106#33', 5, 'setter', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","문제 없음. 새 lure_quote(①)는 빈칸 문장의 automatically 자리로 why_tempting과 맞는다."]'::jsonb, '["문장 10개 확인(''열 문장'' 사실), 7번 cars, 10번 extension","정답 5 일치, 23자·한 번 출현"]'::jsonb),
  ('M2106#33', 5, 'analyst', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)"]'::jsonb, '["문장 10개: 2번 촉각, 3번 length of the latter, 4번 extended end, 7번 자동차, 10번 extension 일치.","①③④ lure_quote 각 1회, 각 why_tempting과 맞음."]'::jsonb),
  ('M2106#33', 5, 'tutor', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","선지①③④ 세 lure_quote가 모두 지문 그대로이고(1·3·3번 문장), 각 why_tempting·how_to_reject(2번 ''끝으로 느낀다'', 3번 the latter=드라이버 길이, 4번 extended end)와 위치가 맞는다.","solve_procedure는 빈칸 위치·주어/부사·마지막 요약어·방향 화살표 순으로 답을 몰라도 실행 가능하다."]'::jsonb, '["문장 10개를 세어 2·3·4·5·7·10번 지칭 확인","answer_locus 인용이 10번 문장과 일치"]'::jsonb),
  ('M2109#30', 5, 'setter', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","문제 없음. lure_quote가 ③ unrelated를 담고 6번 문장에 있다."]'::jsonb, '["문장 9개: 6번 작동 과정, 7·8번 감시 과정, 9번 inappropriate 확인","정답 4 일치, 32자"]'::jsonb),
  ('M2109#30', 5, 'analyst', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)"]'::jsonb, '["문장 9개: 3번 예시, 5번 ironic, 6번 operating, 7·8번 monitoring, 9번 accessible 일치.","③ lure_quote 1회, 정답 근거(8번) 아님."]'::jsonb),
  ('M2109#30', 5, 'tutor', '["독립 검수 2026-11-14(끌리는 구절 판본 · 승계 행과 별개)","lure_quote(③ unrelated 구절)는 6번 문장에 그대로 있고, how_to_reject가 작동 과정(무관한 생각 찾기)과 감시 과정(어긋남 감지)의 역할 구분으로 정확히 거부한다.","solve_procedure는 두 과정 역할 정리→조건절 대체 대상·대체물 비교로 답을 몰라도 실행 가능하다."]'::jsonb, '["문장 9개를 세어 6·7·8·9번 지칭 확인","answer_locus 인용이 8번 문장 조건절과 일치"]'::jsonb)
  ) as v(item_id, version, persona, findings, checked)
  join public.csat_item_analyses a on a.item_id = v.item_id and a.version = v.version and a.source = 'lure-quote-20261114'
on conflict (analysis_id, persona, reason) do nothing;

update public.csat_item_analyses set status = 'in_review', updated_at = now()
 where source = 'lure-quote-20261114' and status = 'published' and item_id in ('2018#29', '2020#32', '2020#42', 'M2109#40');
