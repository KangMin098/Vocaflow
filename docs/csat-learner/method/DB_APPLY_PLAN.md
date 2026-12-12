# DB 반영 계획 — 승인 대기 (적용하지 않음)

> 검수 세션이 사용자 승인을 받아 적용한다(INBOX 2026-12-06 「살아 있는 결정」). 여기 적은 SQL 은 아직 어디에도 적용하지 않았다.
> 다른 조가 같은 파일에 절을 더할 수 있다 — 절마다 따로 승인 · 적용한다.

## 1. funnel_events 허용 목록 — 뿌리 화면 · 전이 연결 이벤트 2종 (INBOX 18:15 ⓑ #6)

- 대상: `public.funnel_events` 의 CHECK 제약 `funnel_events_event_check` — 이름 2개를 **더하기만** 한다(기존 행 0 변경 · 데이터 삭제 없음).
- 이름: `csat_root_selected`(props `root: R1|R2|R3|R4` · `action: select|clear`) · `csat_transfer_link_opened`(props `root: R1|R2|R3|R4|none`). 문항 id · 정답 · 점수 없음(D3).
- 적용 전에는 클라이언트가 보내도 서버 insert 가 경고만 남긴다(화면은 그대로 동작).
- 방식: `supabase/migrations/20261206173200_funnel_events_csat_process_bundle_step.sql` 과 같다 — 지금 정의를 읽어 OR 절 하나를 덧붙임. 둘 다 이미 있으면 건너뜀 · 하나만 있으면 멈춤 · 적용 후 VALID 확인 실패 시 전부 되돌림.
- 적용 뒤 저장소 기록 파일 이름(제안): `supabase/migrations/<적용시각>_funnel_events_csat_root_transfer.sql`.

```sql
set local lock_timeout = '3s';
set local statement_timeout = '60s';
lock table public.funnel_events in access exclusive mode;

do $$
declare
  v_names constant text[] := array['csat_root_selected', 'csat_transfer_link_opened'];
  v_def text;
  v_valid boolean;
  v_comment text;
  v_inner text;
  v_n integer;
  v_have integer := 0;
  v_after_valid boolean;
  n text;
begin
  select count(*) into v_n from pg_catalog.pg_constraint c where c.conrelid = 'public.funnel_events'::regclass and c.contype = 'c' and c.conname = 'funnel_events_event_check';
  if v_n <> 1 then raise exception 'csat_root: funnel_events_event_check 가 정확히 1개가 아니다(%)', v_n; end if;
  select pg_catalog.pg_get_constraintdef(c.oid), c.convalidated, pg_catalog.obj_description(c.oid, 'pg_constraint')
    into strict v_def, v_valid, v_comment
    from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check' and c.contype = 'c';
  if not v_valid then raise exception 'csat_root: 원래 제약이 NOT VALID'; end if;
  foreach n in array v_names loop
    if pg_catalog.strpos(v_def, '''' || n || '''') > 0 then v_have := v_have + 1; end if;
  end loop;
  if v_have = 2 then raise notice 'csat_root: 두 이름이 이미 있다 — 건너뜀'; return; end if;
  if v_have = 1 then raise exception 'csat_root: 두 이름 가운데 하나만 있다 — 멈춤'; end if;
  v_inner := pg_catalog.substring(v_def, '^CHECK \((.*)\)$');
  if v_inner is null then raise exception 'csat_root: CHECK 식을 꺼내지 못했다'; end if;

  alter table public.funnel_events drop constraint funnel_events_event_check;
  execute 'alter table public.funnel_events add constraint funnel_events_event_check check (' || v_inner
    || ' OR (event = ANY (ARRAY[''csat_root_selected''::text, ''csat_transfer_link_opened''::text])))';
  if v_comment is not null then
    execute pg_catalog.format('comment on constraint funnel_events_event_check on public.funnel_events is %L', v_comment);
  end if;

  select c.convalidated into strict v_after_valid from pg_catalog.pg_constraint c
   where c.conrelid = 'public.funnel_events'::regclass and c.conname = 'funnel_events_event_check';
  if not v_after_valid then raise exception 'csat_root: 적용 후 제약이 VALID 가 아니다'; end if;
end
$$;
```

복구 SQL(두 이름의 행이 0행일 때만 — 행이 있으면 지우지 말고 멈춘다):

```sql
DO $$ DECLARE v_def text; v_tail constant text := ' OR (event = ANY (ARRAY[''csat_root_selected''::text, ''csat_transfer_link_opened''::text]))))'; BEGIN
  IF (SELECT count(*) FROM public.funnel_events WHERE event IN ('csat_root_selected','csat_transfer_link_opened')) > 0 THEN RAISE EXCEPTION '행이 있다 — 되돌리지 않는다'; END IF;
  SELECT pg_get_constraintdef(oid) INTO STRICT v_def FROM pg_constraint WHERE conrelid = 'public.funnel_events'::regclass AND conname = 'funnel_events_event_check';
  IF right(v_def, length(v_tail)) <> v_tail THEN RAISE EXCEPTION '정의 꼬리가 예상과 다르다'; END IF;
  ALTER TABLE public.funnel_events DROP CONSTRAINT funnel_events_event_check;
  EXECUTE 'ALTER TABLE public.funnel_events ADD CONSTRAINT funnel_events_event_check ' || left(v_def, length(v_def) - length(v_tail)) || '))';
END $$;
```

확인(적용 뒤): `select pg_get_constraintdef(oid) from pg_constraint where conname = 'funnel_events_event_check';` 꼬리에 두 이름이 있어야 한다.

## 2. 분석 overlay → 원본 분석 칸 (INBOX 18:15 ⓑ #7)

> 지금 화면은 overlay 를 먼저 읽는다(`lib/csat/method/overlay.ts :: analysisWithOverlay · typeReportWithOverlay`). 이 SQL 은 DB 원본도 같은 값으로 맞추는 선택 단계다 — 적용하지 않았다.

- **무엇**: 평가원 문항 718개(2차 holdout 2023 · M2409 · 2018 제외)의 발행 최신판 `csat_item_analyses` 세 칸(`design_intent` text · `solve_procedure` jsonb · `choice_analysis` jsonb)과 평가원 유형 보고 26행의 `csat_type_reports.recurring_traps`(jsonb). 함정 이름을 원장 오답 갈래 1벌로, 풀이 글을 원장 걸음 말로.
- **바꾸지 않는 것**: 정답 · `verdict` · `why_correct` · 정답 선지 칸 전체 · `answer_locus` · `measured_ability` — 조립 스크립트(`compose-overlay.mjs`)가 verdict/why_correct 동일성을 검사한 줄만 실었다.
- **규모**: UPDATE 2,180문(문항 칸 2,154 · 유형 보고 26). 한 트랜잭션.
- **묶임**: 문항 UPDATE 는 `item_id + status='published' + version=<내보낼 때 판>` 에 묶인다 — 그 뒤 새 판이 생긴 문항은 0행(덮지 않는다). 유형 보고는 `type_id + organizer='kice' + grade=0 + status='published'`.
- **DDL · 삭제 없음.** 데이터 삭제 · DROP · TRUNCATE 0.

### SQL 전문

전문이 2.4 MB 라 이 문서에 붙이지 않고 생성 파일로 둔다(생성기 `scripts/csat/method/m5/overlay/emit-db-sql.mjs`, 입력 = `analysis-overlay/*.json` + 내보낸 원본 `scripts/csat/method/m5/overlay/in/*.json`).

| 파일 | 문 수 | 바이트 | sha256 |
|---|---|---|---|
| `docs/csat-learner/method/db-apply/overlay-v2.2.apply.sql` | 2,180 | 2,474,838 | `402ff644ccc997dba9ccd93b803ce66390f0630fb77b84498164f484a056020f` |
| `docs/csat-learner/method/db-apply/overlay-v2.2.rollback.sql` | 2,180 | 3,512,780 | `d7261835360a734636edb065cf961235dd06eb97fc44a8b68afdcdd1ec6756f6` |

> 다시 만듦 2026-12-07(#18b): 19:23 판 이후 overlay 가 바뀌어 `node scripts/csat/method/m5/overlay/emit-db-sql.mjs` 로 apply 를 다시 만들었다(옛 sha `970b149c…` 폐기). rollback 은 원본 값(`overlay/in/` · 내보낸 판)이 그대로라 sha 가 같다. 원본 값은 2026-12-06 내보낸 것 — 승인 직전에 DB 원본 판이 바뀌었으면 `version` 묶임으로 그 문항은 0행이 된다(덮지 않음). DB 에는 적용하지 않았다.

문 꼴(전문의 모든 줄이 이 두 꼴 중 하나다):

```sql
BEGIN;
UPDATE public.csat_item_analyses SET <design_intent|solve_procedure|choice_analysis> = $ov$<값>$ov$[::jsonb]
  WHERE item_id = '<회차#번호>' AND status = 'published' AND version = <판>;
UPDATE public.csat_type_reports SET recurring_traps = $ov$<값>$ov$::jsonb
  WHERE type_id = '<유형>' AND organizer = 'kice' AND grade = 0 AND status = 'published';
COMMIT;
```

### 적용 전 확인 · 적용 뒤 검증

1. 파일 sha256 이 위 표와 같은지(`sha256sum`). 다르면 적용하지 않는다.
2. 적용 전: `SELECT count(*) FROM csat_item_analyses a JOIN (VALUES …) v(item_id, version) USING (item_id, version) WHERE a.status='published'` 로 718문항의 판이 그대로 있는지(판이 바뀐 문항은 0행으로 남는다 — 정상).
3. 적용 뒤: 바뀐 행의 `choice_analysis` 안 `verdict` 분포가 적용 전과 같은지, `trap` 고유값이 갈래 10개 안인지(`SELECT DISTINCT jsonb_array_elements(choice_analysis)->>'trap'`).
4. overlay 와 DB 가 같아진 뒤에는 overlay 줄을 지워도 화면이 같다 — 지우는 것은 별도 결정.

### 되돌리기

`overlay-v2.2.rollback.sql` — 내보낸 시점(2026-12-06)의 원본 값을 같은 조건으로 되쓴다. 적용과 되돌리기 사이에 다른 판이 생기면 그 문항은 양쪽 모두 0행.
