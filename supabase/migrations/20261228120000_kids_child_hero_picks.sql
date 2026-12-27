-- supabase/migrations/20261228120000_kids_child_hero_picks.sql
-- 제안 · 미적용 · 앱에 연결하지 않음(2026-12-28). 적용은 사용자가 이 SQL 을 보고 승인한 뒤에만.
-- 레벨마다 고른 주인공(PLAY_CHARACTER_GROWTH_DESIGN §13 · 게시판 §78)을 기기 밖에도 두고 싶을 때의 칸.
-- 지금 앱은 이 기기의 localStorage 에만 둔다(lib/play-device/hero-picks). 생년월일 · 성별은 받지 않는다.
-- 모양: {"picks":{"1":"zig","2":"kol"},"me":"zig"} — 이름은 grow/cast.ts 의 Who. 지은 말(say)은 서버로 보내지 않으므로 넣지 않는다.
-- 영향: kids_child_profiles 에 null 가능 칸 하나. 기존 행 · RLS · 함수는 바뀌지 않는다. 데이터 삭제 없음.
alter table public.kids_child_profiles
  add column if not exists hero_picks jsonb
  check (
    hero_picks is null or (
      jsonb_typeof(hero_picks) = 'object'
      and (hero_picks - array['picks', 'me']) = '{}'::jsonb
      and (not hero_picks ? 'picks' or jsonb_typeof(hero_picks -> 'picks') = 'object')
      and (not hero_picks ? 'me' or jsonb_typeof(hero_picks -> 'me') = 'string')
      and pg_column_size(hero_picks) <= 512
    )
  );
comment on column public.kids_child_profiles.hero_picks is
  '무리(1~3)마다 아이가 고른 주인공 이름과 홈에서 되돌린 「나」. 화면 차례 · 모습에만 쓴다. 채점 · 보상과 잇지 않는다';
