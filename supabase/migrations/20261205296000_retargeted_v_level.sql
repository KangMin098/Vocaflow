-- supabase/migrations/20261205296000_retargeted_v_level.sql
--
-- 상태: **적용하지 않음 — 사용자 승인 대기** (2026-12-05 작성)
--
-- 목적: 교재 원작의 목표 칸(composed_spec.target_v_level)을 덮어쓰지 않고, 자가 잰 읽히는 칸으로
--   다시 정한 칸을 별도 컬럼에 더한다(가산). 서가·공급 지도·추천은 readable_from_v 로만 낸다.
--   O5 는 retargeted_v_level(있으면) = readable_from_v 이면 PASS (docs/curriculum/ORIGINAL_GATES.md).
--   근거: docs/proposals/segment-design.inbox.md 「판정 — 적용 · 낮은 칸 다시 쓰기 · O5 (18:55)」 2.
--
-- 영향: 컬럼 추가(nullable · 기본값 없음 → 테이블 재작성 없음). 기존 행·트리거·RPC 불변.
--
-- 되돌리기:
--   ALTER TABLE public.library_articles DROP COLUMN IF EXISTS retargeted_v_level;
--   (컬럼 삭제는 그 안의 백필 값도 지운다 — 값은 readable_from_v 에서 다시 만들 수 있다.)

ALTER TABLE public.library_articles
  ADD COLUMN IF NOT EXISTS retargeted_v_level smallint
  CHECK (retargeted_v_level IS NULL OR retargeted_v_level BETWEEN 0 AND 11);

COMMENT ON COLUMN public.library_articles.retargeted_v_level IS
  '교재 원작의 다시 정한 칸 — 목표(composed_spec.target_v_level)보다 자가 잰 읽히는 칸(readable_from_v)이 2칸 이상 높을 때 readable_from_v 값을 적는다. 목표는 덮지 않는다. 서가·추천은 readable_from_v 로만 낸다. NULL = 다시 정하지 않음. 20261205296000.';

-- ============================================================================
-- [별도 블록 — 백필 UPDATE] 위 컬럼 추가와 따로 승인·실행한다(데이터 쓰기).
--   순서: 20261205295000(굴절 기본형) 적용 → 대상 글 compute_article_coverage 재계산 → 이 UPDATE.
--   (재계산 전에 돌리면 해소될 15편에도 값이 들어간다.)
--   측정(2026-12-05, 현재 자): 대상 = 교재 원작 csat_korean 355편 · low_rung_reading 0편.
--     295000 적용·재계산 뒤 예상 340편.
--   되돌리기: UPDATE public.library_articles SET retargeted_v_level = NULL
--             WHERE retargeted_v_level IS NOT NULL;   -- 이 컬럼은 이 백필만 쓴다
-- ============================================================================
-- UPDATE public.library_articles
--    SET retargeted_v_level = readable_from_v
--  WHERE source = 'original'
--    AND adapted_from_id IS NULL
--    AND composed_spec->>'written_by' = 'claude_code_drain'
--    AND composed_spec ? 'target_v_level'
--    AND readable_from_v IS NOT NULL
--    AND readable_from_v - (composed_spec->>'target_v_level')::int >= 2
--    AND retargeted_v_level IS DISTINCT FROM readable_from_v;
