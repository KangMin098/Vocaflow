-- supabase/migrations/20261113110000_learning_records_event_dedupe.sql
-- DRAFT — 사용자 승인 전 적용 금지. 선행 조건: scripts/db/20261113-learning-records-dedupe/cleanup.sql 적용(중복 9쌍 제거).
--
-- 목적: 한 평가(event)가 learning_records 에 두 번 적재되는 것을 DB 가 막는다.
--   평가 이벤트 키 = (user_id, vocabulary_id, attempted_at). attempted_at 은 클라이언트가 평가한 순간의 ms 타임스탬프
--   (flush-actions → resultToRecordPayload 가 reviewedAt 을 그대로 넣는다)라 같은 단어의 정당한 반복 복습은 시각이 달라 막히지 않는다.
--   서버 가드는 읽고-쓰기라 동시 전송(이탈 beacon + 확인 fetch)이 경합으로 둘 다 통과했다(2026-11-13 실측 9쌍 — 이탈·재진입 이중 마운트·다른 탭).
--   flush-actions 는 이 인덱스의 23505 를 「이미 적재됨(duplicated)」으로 받아 ACK 하고 카드를 되돌리지 않는다.
-- 영향: 전체 이력 중복 그룹은 정리 후 0(2026-11-13 조회). vocabulary_id NULL 행은 NULL 끼리 구별되어 영향 없음.
--   attempted_at 을 생략하는 다른 생산자가 한 문장에서 같은 단어를 두 줄 넣으면(default now() 동일) 실패한다 — 현재 이력 0건.
-- 복구: DROP INDEX IF EXISTS public.learning_records_event_uniq;
create unique index if not exists learning_records_event_uniq
  on public.learning_records (user_id, vocabulary_id, attempted_at);
