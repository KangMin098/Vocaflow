-- supabase/migrations/20261114232000_csat_analysis_publish_leak_fix.sql
--
-- 풀이 단계 고친 판본 5건 발행(개발 DB): 서로 결과를 보지 않는 세 명(setter · analyst · tutor) 모두 pass + 탐구 자료 독립 검수(rv-leakfix-20261114) pass.
--   2020#42 v8 · 2025#42 v6 · M2706#29 v6 · 2020#30 v9 · 2026#30 v9.
--   tutor revise 4건(2025#30 · M2209#30 · M2506#30 · 2023#30)은 in_review 로 둔다.
-- 재실행 안전.
-- 복구:
--   update public.csat_item_analyses set status = 'in_review', updated_at = now() where source = 'leak-fix-20261114' and status = 'published';
--   delete from public.csat_analysis_reviews r using public.csat_item_analyses a
--    where r.analysis_id = a.id and a.source = 'leak-fix-20261114' and r.findings->>0 = '세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)';

insert into public.csat_analysis_reviews (analysis_id, persona, verdict, findings, checked)
select a.id, v.persona, 'pass', v.findings, v.checked
  from (values
  ('2020#42', 8, 'setter', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["9문장 기준 [5] missing ingredient·[6] Uncertainty 문장 번호 일치. 절차 1단계 평가어(dangerous phrase·missing ingredient) 지문과 일치.","절차대로 hands-on 부족/minds-on 권장 방향을 세우면 (d)만 반대 방향으로 남아 정답 4에 도달."]'::jsonb),
  ('2025#42', 6, 'setter', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["12문장 기준 [5]~[12] 번호 일치. 1단계 인용(breakthrough·shaped our history)이 [4]·[9]에 실재.","목적어 끝까지 읽는 2단계가 (e) excludes와 목적어 목록의 충돌을 드러내 정답 5로 이어짐."]'::jsonb),
  ('M2706#29', 6, 'setter', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["8문장 기준 [2][3][6][7][8] 번호 일치. 각 선지 배제 문법 설명 사실상 정확.","관계사 점검(선행사 유무·빠진 성분)으로 styles 뒤 what만 아니오, 정답 2."]'::jsonb),
  ('2020#30', 9, 'setter', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["7문장 기준 번호 일치. 2단계 only if 문장(3번)과 More generally 경계 실재.","사례 단계 대응으로 6번 Before denying이 다른 후보를 따지라는 주절과 어긋나 정답 4."]'::jsonb),
  ('2026#30', 9, 'setter', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["8문장 기준 번호 일치. contrasting realities·But 문장 칸 나누기 지문과 일치.","공식 경기의 승리 우선 흐름에 abandon competitive advantages가 반대, 정답 5."]'::jsonb),
  ('2020#42', 8, 'analyst', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)","(d) 만 hands-on 비판·minds-on 권장 방향과 어긋나 「아니오」, (a)(b)(c)(e) 는 「예」로 갈린다.","오답 선지에 trap/why_tempting 이 없는 것은 이 유형의 알려진 설계 공백(불합격 사유 아님)."]'::jsonb, '["문장을 직접 세어 절차의 문장·어구 참조를 지문과 대조했다.","다섯 밑줄에 예/아니오 판정을 적용해 정답만 「아니오」가 되는지 확인했다."]'::jsonb),
  ('2025#42', 6, 'analyst', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)","(e) excludes 만 목적어(강한 쥐기·타격)와 결합해 손이 도구를 만든다는 논지와 반대가 되고 나머지는 같은 방향이다.","오답 선지에 trap/why_tempting 이 없는 것은 이 유형의 알려진 설계 공백(불합격 사유 아님)."]'::jsonb, '["문장을 직접 세어 절차의 문장·어구 참조를 지문과 대조했다.","다섯 밑줄에 예/아니오 판정을 적용해 정답만 「아니오」가 되는지 확인했다."]'::jsonb),
  ('M2706#29', 6, 'analyst', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)","형태-역할 대조로 ② what(선행사 styles + 주어 빠진 절)만 「아니오」, 나머지 부사·to부정사·수동 분사·복수 소유격은 「예」.","오답 선지에 trap/why_tempting 이 없는 것은 이 유형의 알려진 설계 공백(불합격 사유 아님)."]'::jsonb, '["문장을 직접 세어 절차의 문장·어구 참조를 지문과 대조했다.","다섯 밑줄에 예/아니오 판정을 적용해 정답만 「아니오」가 되는지 확인했다."]'::jsonb),
  ('2020#30', 9, 'analyst', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)","사례 단계 대응으로 ④ denying 만 남은 설명을 받아들이기 전 확인하라는 주절과 어긋난다. only if 문장(3번째) 참조도 맞다.","오답 선지에 trap/why_tempting 이 없는 것은 이 유형의 알려진 설계 공백(불합격 사유 아님)."]'::jsonb, '["문장을 직접 세어 절차의 문장·어구 참조를 지문과 대조했다.","다섯 밑줄에 예/아니오 판정을 적용해 정답만 「아니오」가 되는지 확인했다."]'::jsonb),
  ('2026#30', 9, 'analyst', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)","결과 중시·승리 우선 흐름에서 ⑤ abandon 만 반대 방향. 결과(outcome)는 실제로 앞 세 문장 안(3번째)에 있다.","오답 선지에 trap/why_tempting 이 없는 것은 이 유형의 알려진 설계 공백(불합격 사유 아님)."]'::jsonb, '["문장을 직접 세어 절차의 문장·어구 참조를 지문과 대조했다.","다섯 밑줄에 예/아니오 판정을 적용해 정답만 「아니오」가 되는지 확인했다."]'::jsonb),
  ('2020#42', 8, 'tutor', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["다섯 밑줄을 같은 기준(글의 주장과 같은 방향인가)으로 판정하게 한다.","on_fail 인용 어구는 (c) 문장 등 정답이 아닌 쪽이라 누설 없음."]'::jsonb),
  ('2025#42', 6, 'tutor', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["논지 근거 문장은 밑줄 없는 문장이다.","수식 대상 적기 기준이 다섯 밑줄 모두에 적용된다."]'::jsonb),
  ('M2706#29', 6, 'tutor', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["유형별 점검 목록은 일반 어법 체크리스트로 다섯 밑줄 모두에 제시된다.","교정형을 직접 주지 않는다."]'::jsonb),
  ('2020#30', 9, 'tutor', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["사례 단계 대응표(후보 확인·탈락·남은 설명·후보 전체)는 각 밑줄에 하나씩 대응해 정답만 집지 않는다.","only if 문장은 밑줄 없는 문장이다."]'::jsonb),
  ('2026#30', 9, 'tutor', '["세 명 독립 검수 2026-11-14(풀이 단계 고친 판본)"]'::jsonb, '["흐름 요약(결과 중시·배려·승리 우선)은 밑줄 없는 문장과 ①~④ 공통 맥락에서 나온다.","⑤ 문장 고유 어구 인용 없음."]'::jsonb)
  ) as v(item_id, version, persona, findings, checked)
  join public.csat_item_analyses a on a.item_id = v.item_id and a.version = v.version and a.source = 'leak-fix-20261114'
 where not exists (select 1 from public.csat_analysis_reviews x where x.analysis_id = a.id and x.persona = v.persona);

update public.csat_item_analyses set status = 'published', updated_at = now()
 where source = 'leak-fix-20261114' and status = 'in_review' and item_id in ('2020#42','2025#42','M2706#29','2020#30','2026#30');
