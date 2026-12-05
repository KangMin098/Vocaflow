-- supabase/migrations/20261205280000_class_band_distribution.sql
-- 4막 O — 교사 화면의 「구간·칸 분포」 한 장. **승인 대기 — 적용하지 않음.**
-- 왜 RPC 인가: user_profiles RLS 는 본인·관리자만 읽는다(정책 "own data" · profiles_admin_read).
--   교사가 학생 프로필 행을 직접 읽게 열지 않고, 그 학급의 **집계(band · level · n)만** 돌려준다.
-- 칸은 진단된 경우만(v_level_diagnosed_at IS NOT NULL OR current_v_level > 0 — lib/learner/v-level-diagnosed.ts 와 같은 규칙),
--   미진단은 level NULL. 교사가 아니면 0행(is_class_teacher 판정).
-- 쓰기 없음 · 새 테이블 없음. 되돌리기: _rollback_20261205280000_class_band_distribution.sql

create or replace function public.class_band_distribution(p_class_id uuid)
returns table(band text, level smallint, n integer)
language sql
stable
security definer
set search_path to 'public'
as $$
  select up.audience_band as band,
         case when up.v_level_diagnosed_at is not null or coalesce(up.current_v_level, 0) > 0
              then up.current_v_level::smallint end as level,
         count(*)::integer as n
  from public.class_members cm
  left join public.user_profiles up on up.user_id = cm.user_id
  where cm.class_id = p_class_id
    and public.is_class_teacher(p_class_id, (select auth.uid()))
  group by 1, 2
$$;

revoke all on function public.class_band_distribution(uuid) from public, anon;
grant execute on function public.class_band_distribution(uuid) to authenticated;
