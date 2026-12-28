-- supabase/migrations/20261228120000_kids_child_hero_picks.sql
-- 고른 주인공 · 지은 말을 기기 밖에도(PLAY_CHARACTER_GROWTH_DESIGN §13 · 게시판 §78) — 기기를 바꿔도 이어진다.
-- 57차(2026-12-28) 사용자 조율: 상시 승인 기준으로 개발 DB 에 넣는다. 기기 값과 서버 값이 다르면 최근 것(at)을 따른다.
-- 모양: {"picks":{"1":"zig","2":"kol"},"me":"zig","say":"I like red.","met":[1,2],"at":"2026-12-28T00:00:00.000Z"}
--   이름은 grow/cast.ts 의 Who. 횟수 · 점수 · 기록은 두지 않는다(화면 차례 · 모습 · 지은 말 한 줄만). 생년월일 · 성별 없음.
-- 영향: kids_child_profiles 에 null 가능 칸 하나 + 보호자 본인 아이만 쓰는 함수 하나. 기존 행 · RLS(읽기) 그대로. 데이터 삭제 없음.
alter table public.kids_child_profiles
  add column if not exists hero_picks jsonb
  check (
    hero_picks is null or (
      jsonb_typeof(hero_picks) = 'object'
      and (hero_picks - array['picks', 'me', 'say', 'met', 'at']) = '{}'::jsonb
      and (not hero_picks ? 'picks' or jsonb_typeof(hero_picks -> 'picks') = 'object')
      and (not hero_picks ? 'me' or jsonb_typeof(hero_picks -> 'me') = 'string')
      and (not hero_picks ? 'say' or (jsonb_typeof(hero_picks -> 'say') = 'string' and length(hero_picks ->> 'say') <= 240))
      and (not hero_picks ? 'met' or jsonb_typeof(hero_picks -> 'met') = 'array')
      and jsonb_typeof(hero_picks -> 'at') = 'string'
      and pg_column_size(hero_picks) <= 1024
    )
  );
comment on column public.kids_child_profiles.hero_picks is
  '무리(1~3)마다 고른 주인공 · 홈에서 되돌린 「나」 · 지은 말 한 줄 · 본 만남 · 고친 때(at). 화면 차례 · 모습에만. 채점 · 보상 · 횟수와 잇지 않는다';

-- 보호자 본인 아이에게만. 들어온 값의 at 이 지금 값보다 늦을 때만 바꾼다(같거나 이르면 그대로). 남은 값을 돌려준다.
create or replace function public.set_kids_child_hero_picks(p_child uuid, p_value jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare cur jsonb;
begin
  if p_value is null or jsonb_typeof(p_value) <> 'object' or jsonb_typeof(p_value -> 'at') is distinct from 'string' then raise exception 'bad value'; end if;
  perform (p_value ->> 'at')::timestamptz;
  select hero_picks into cur from public.kids_child_profiles where id = p_child and guardian_id = auth.uid() for update;
  if not found then raise exception 'not owner'; end if;
  if cur is null or (cur ->> 'at')::timestamptz < (p_value ->> 'at')::timestamptz then
    update public.kids_child_profiles set hero_picks = p_value where id = p_child and guardian_id = auth.uid();
    return p_value;
  end if;
  return cur;
end $function$;
revoke all on function public.set_kids_child_hero_picks(uuid, jsonb) from public, anon;
grant execute on function public.set_kids_child_hero_picks(uuid, jsonb) to authenticated;
