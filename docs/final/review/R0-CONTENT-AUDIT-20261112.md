# R0 학습자 노출 콘텐츠 계보(lineage) 감사 — 2026-11-12

- 기준: VG-L2-C1 · VG-L3-C1-01 · R0-CONTENT · DB `jajenrevcbmrpaliomxv` · 측정일 2026-11-12
- **데이터 변경 없음** — 모든 질의는 `mcp__supabase__execute_sql` 의 SELECT 전용이다. 마이그레이션·쓰기 없음.
- **번역본 도서 결정(13권)은 이 감사에서 제외 · 결정 대기(PENDING)** 다. 아래 수치는 그 결정을 반영하지 않는다.

## 1. 학습자 노출 집합 정의 (코드 근거)

| # | 클래스 | 노출 조건 | 코드 근거 |
|---|---|---|---|
| 1 | 도서 | `library_books.status='published'` | 라이브러리 목록·리더 |
| 2 | 단어 세트 | `shared_word_sets.is_published=true` | 공개 세트 목록 |
| 3 | 저작 문항 | `authored_item` 중 `content_qualification(artifact_kind='authored_item')` → `content_release_approval` 존재 · `content_release_revocation` 없음 | `apps/web/src/lib/csat/authored/server.ts` L101–112 |
| 4 | 기출형 연습 문항 | `csat_dcp_items.kind='article'` + 원문 `status in(ready,published)` · `display_only=false` · `csat_source_is_eligible` | RPC `textbook_practice_items` · `prescribe_today` (`lib/learner/dcp-actions.ts`) |
| 5 | 연습용 지문 | `library_articles` 중 (`status='published' and copyright_safe_in_kr`) 또는 4번 문항의 원문 | `lib/learner/article-practice-activity.ts` L124–126 · `plan-actions.ts` L405 |

`csat_source_is_eligible` 을 행마다 호출하면 statement timeout 이라, 함수 정의(policy_version=4 · 입력 지문 일치 또는(지문 없을 때) source_updated_at=updated_at — 2026-11-12 런타임과 같게 정정 · grade usable/excerpt · blockers=[] · 문항 존재 시 excerpt 허용)를 집합 조인으로 그대로 풀었다.

## 2. 계보 완전성 정의 (출처 + 권리 근거 + 개정/해시)

| 클래스 | 출처 식별자 | 권리 근거 | 개정/해시 |
|---|---|---|---|
| 도서 | `source_id` 또는 `source_url` | `license` 비어 있지 않음 + `copyright_safe_in_kr=true` | `source_fetched_at`(원문 스냅샷 시각 — 도서에 본문 해시 컬럼이 없어 대용) |
| 단어 세트 | `source_run_id` | `source_attributions` 비어 있지 않은 배열 | `version` |
| 저작 문항 | `provenance->>'derivedFrom'` | `provenance->>'rights'` | 미철회 출시 자격의 `gold_hash`/`source_hash`/`artifact_revision` 중 하나 |
| 기출형 문항 | 원문 `source_id`/`source_url` | 원문 `license`(또는 `license_class`) + `copyright_safe_in_kr` | 원문 `content_hash`(문항 자체 해시 컬럼 없음) |
| 지문 | `source_id`/`source_url` | `license`/`license_class` + `copyright_safe_in_kr` | `content_hash` |

## 3. 결과

| 클래스 | 노출 수 | 완전 | 누락 | 출처 누락 | 권리 누락 | 개정 누락 |
|---|---:|---:|---:|---:|---:|---:|
| 1 도서 | 303 | 32 | 271 | 0 | 0 | 271 |
| 2 단어 세트 | 10,857 | 0 | 10,857 | 10,857 | 10,857 | 0 |
| 3 저작 문항 | 8 | 8 | 0 | 0 | 0 | 0 |
| 4 기출형 문항 | 116,287 | 116,287 | 0 | 0 | 0 | 0 |
| 5 연습 지문 | 9,645 | 9,642 | 3 | 0 | 0 | 3 |
| **누락 합계** | | | **11,131** | | | |

해석:
- 단어 세트는 세트 단위 계보 컬럼(`source_run_id` · `source_attributions`)이 전부 비어 있다(배열은 있으나 길이 0). 단어 단위 계보(shared_words audit chain)는 이 정의 밖이므로, 세트 계보를 채울지 정의를 단어 단위로 바꿀지 결정이 필요하다.
- 도서 271권은 출처·권리는 있고 `source_fetched_at` 만 없다. 도서에는 본문 해시 컬럼 자체가 없어 개정 근거가 약하다.
- 지문 3편은 `content_hash` 누락.
- 저작 문항: `authored_item` 9행 중 미철회 출시 승인 8행.

## 4. 누락 목록 (처음 50건 / 전체 11,131건)

| 클래스 | id | 제목 | 누락 |
|---|---|---|---|
| 지문 | 026e7019-cc35-4fe3-87d4-85c8812ce51f | From Earth to Sky: How Minerals Create the Dazzlin… | revision |
| 지문 | 893b8c4d-1ecf-4c38-8199-be441f6740d8 | Saudi Arabia | revision |
| 지문 | 0389e9bd-304c-4b99-9aad-a44d5a685b2f | What a Solar Superstorm Could Mean for the US | revision |
| 도서 | e6416198-be0d-4c33-9e28-6e2effc0610e | 813 | revision |
| 도서 | 66b084a0-72a1-414a-98ea-3c27308772fc | A Christmas Carol | revision |
| 도서 | 7d104710-ec65-437c-972a-8261c7a63144 | A Connecticut Yankee in King Arthur's Court | revision |
| 도서 | c1506062-318d-44e7-a192-69ff913d441c | A House of Gentlefolk | revision |
| 도서 | b6864c3c-eb1e-4847-8803-177f07ec4b8f | A Little Princess | revision |
| 도서 | 3b012996-1b33-4f7d-92b9-0c4bd7586790 | A Sicilian Romance | revision |
| 도서 | b7706416-107f-4758-9402-f90603c7310c | A Study in Scarlet | revision |
| 도서 | 0200698f-d55f-473c-9337-19ab383e9f5c | A Vindication of the Rights of Woman | revision |
| 도서 | f7a7d76c-5627-46dc-a1d8-8e0d149e63c2 | A Voice from the South | revision |
| 도서 | 07dce428-ef57-4e34-9849-8d5c28cdae14 | A Voyage to Arcturus | revision |
| 도서 | 97df0d13-a99f-463b-b613-75b2c241b3a2 | A Week on the Concord and Merrimack Rivers | revision |
| 도서 | 638b6926-5703-44c2-b937-a939665211fa | A Woman of No Importance | revision |
| 도서 | f876ceb6-a9cf-4826-98f2-86674122a3c9 | A Woman of Thirty | revision |
| 도서 | 2e5a72b8-c681-4ceb-882a-f9915bf04e19 | A Yankee in the Trenches | revision |
| 도서 | 88b6fa4e-e7aa-4886-8557-c55da9a8843b | Adam's Breed | revision |
| 도서 | 481d2587-f8f3-46b2-b2da-0eef39d1cd7c | After London | revision |
| 도서 | e478cc59-6ee8-4fdf-af0a-470faeaf3350 | After the Divorce | revision |
| 도서 | 150df447-93bd-4725-8dcf-9e75a1684b0b | Against the Grain | revision |
| 도서 | fa287a15-071a-422e-b306-78d1a4740833 | Agamemnon | revision |
| 도서 | 6d455da3-8699-41dc-b913-f4d613cdb636 | Agnes Grey | revision |
| 도서 | eed0511e-2a28-416a-b7d9-9149fc904716 | Ajax | revision |
| 도서 | 982c2302-6d0f-430b-b4e8-625e3f54f5e4 | Albert Savarus | revision |
| 도서 | b08c9e9d-3b0f-4878-ac7a-19a32ee0ba83 | Alice Adams | revision |
| 도서 | 0d41159f-00fc-4634-9512-297fbbfb39a7 | All's Well That Ends Well | revision |
| 도서 | f8e61712-8647-4ef6-bf59-cf25ec3d20b6 | Allan Quatermain | revision |
| 도서 | 28179095-5a2e-4284-a8c1-22eecca9f96e | Allan Quatermain Stories | revision |
| 도서 | 4a550da2-46ca-46fb-86cc-604219e4258d | Almayer's Folly | revision |
| 도서 | 43b45f45-b92b-408c-8ade-821911167584 | Amaryllis at the Fair | revision |
| 도서 | 39035bf2-1fbf-4d1c-a859-5830e8a11a82 | American Indian Stories | revision |
| 도서 | 46ee6f53-c4a4-44e4-aa3e-1a4c31d35b16 | An American Tragedy | revision |
| 도서 | d8527dc6-f3c7-4b84-b4ce-5c60a3adfaf2 | An Antarctic Mystery | revision |
| 도서 | d8225f41-eed5-4521-a21c-09928f5414d1 | An Autobiography | revision |
| 도서 | fb476368-7e5c-4d63-b5f5-ee92c107dbe8 | An Enquiry Concerning Human Understanding | revision |
| 도서 | 282428c2-d520-41a1-b558-ad6d92128ffe | An Ideal Husband | revision |
| 도서 | 0ee1cb3d-d24a-4936-b63e-8a19c5f8cf7e | An Inquiry Into the Accordancy of War with the Pri… | revision |
| 도서 | 7f43b8f1-0c8c-44cb-b3bd-e6e9d6401ebc | An Outcast of the Islands | revision |
| 도서 | c2db1c21-f462-4e86-bf2a-d36edcd89808 | Anna Karenina | revision |
| 도서 | 6c575c0e-2cd8-4b3e-a7af-ef8f04a32108 | Anna of the Five Towns | revision |
| 도서 | ce538c3a-e7d2-4c34-8630-49a2226b178e | Anne of Avonlea | revision |
| 도서 | 294e13f7-85c1-4281-aa54-2fbc35c1de42 | Anne of Green Gables | revision |
| 도서 | 15629fdd-bef9-4105-b98b-6ef5ef3e6823 | Antigone | revision |
| 도서 | 608f08b7-7aeb-4411-9c10-35576122d97a | Antony and Cleopatra | revision |
| 도서 | 9250d905-d9da-4d3d-8e9f-1d51ae29a911 | Armageddon 2419 A.D. | revision |
| 도서 | af8d5f36-ae23-475d-9538-4f170c72dd47 | Armed with Madness | revision |
| 도서 | ed7b654e-c023-445e-8c61-f33c9933a1a8 | Arrowsmith | revision |
| 도서 | aadc1e2c-16d4-4872-bef5-5ace00b9910a | As You Like It | revision |
| 도서 | 6804dcca-f79f-47bf-a0b9-12cfd1bb4a3f | Ashenden | revision |

나머지(도서 221 · 단어 세트 10,857 전부 source+license 누락)는 §5-4 SQL 로 얻는다.

## 5. 사용한 SQL (전부 SELECT)

### 5-1 존재 · 컬럼 · 함수 확인
```sql
select t, to_regclass('public.'||t) is not null ex from unnest(array['library_books','shared_word_sets','csat_items','csat_dcp_items','library_articles','authored_items','csat_items_public']) t;
select table_name, string_agg(column_name||':'||data_type, ', ' order by ordinal_position) from information_schema.columns where table_schema='public' and table_name in ('library_books','shared_word_sets','authored_item','csat_dcp_items','library_articles','csat_items') group by 1;
select table_name, string_agg(column_name, ',' order by ordinal_position) from information_schema.columns where table_schema='public' and table_name in ('content_qualification','content_release_approval','content_release_revocation','csat_source_eligibility') group by 1;
select proname, pg_get_functiondef(p.oid) from pg_proc p where proname in ('textbook_practice_items','prescribe_today','csat_source_is_eligible') and pronamespace='public'::regnamespace;
select jsonb_object_keys(provenance), count(*) from authored_item group by 1;
select jsonb_typeof(source_attributions), count(*) from shared_word_sets where is_published group by 1;
```

### 5-2 공통 CTE (5-3 · 5-4 앞에 붙인다)
```sql
with
b as (select id::text id, title, (coalesce(source_id,'')<>'' or coalesce(source_url,'')<>'') s, (coalesce(license,'')<>'' and copyright_safe_in_kr is true) l, (source_fetched_at is not null) r from library_books where status='published'),
w as (select id::text, title, (source_run_id is not null) s, (jsonb_typeof(source_attributions)='array' and jsonb_array_length(source_attributions)>0) l, (version is not null) r from shared_word_sets where is_published),
ra as (select distinct q.artifact_ref ref, q.source_hash, q.gold_hash, q.artifact_revision from content_qualification q join content_release_approval a on a.qualification_id=q.id where q.artifact_kind='authored_item' and not exists(select 1 from content_release_revocation v where v.approval_id=a.id)),
au as (select i.ref id, i.ref title, (coalesce(i.provenance->>'derivedFrom','') not in ('','null')) s, (coalesce(i.provenance->>'rights','') not in ('','null')) l, (coalesce(ra.gold_hash, ra.source_hash, ra.artifact_revision) is not null) r from authored_item i join ra on ra.ref=i.ref),
el as (select a.* from library_articles a join csat_source_eligibility e on e.article_id=a.id and e.policy_version=4 and (e.source_input_hash = public.csat_source_input_fingerprint(a) or (e.source_input_hash is null and e.source_updated_at=a.updated_at)) and e.result->>'grade' in ('usable','excerpt') and e.result->'blockers'='[]'::jsonb where a.status in('ready','published') and a.display_only=false and exists(select 1 from csat_dcp_items i where i.kind='article' and i.ref_id=a.id)),
ci as (select i.id::text, a.title, (coalesce(a.source_id,'')<>'' or coalesce(a.source_url,'')<>'') s, (coalesce(a.license,a.license_class,'')<>'' and a.copyright_safe_in_kr is true) l, (coalesce(a.content_hash,'')<>'') r from csat_dcp_items i join el a on a.id=i.ref_id where i.kind='article'),
ar as (select a.id::text, a.title, (coalesce(a.source_id,'')<>'' or coalesce(a.source_url,'')<>'') s, (coalesce(a.license,a.license_class,'')<>'' and a.copyright_safe_in_kr is true) l, (coalesce(a.content_hash,'')<>'') r from library_articles a where (a.status='published' and a.copyright_safe_in_kr) or a.id in (select id from el)),
u as (select '1_books' c,* from b union all select '2_wordsets',* from w union all select '3_authored',* from au union all select '4_csat_items',* from ci union all select '5_articles',* from ar)
```

### 5-3 집계
```sql
select c, count(*) total, count(*) filter (where s and l and r) complete, count(*) filter (where not(s and l and r)) missing,
  count(*) filter (where not s) no_src, count(*) filter (where not l) no_lic, count(*) filter (where not r) no_rev
from u group by c order by c;
```

### 5-4 누락 전체 목록 (§4 는 `limit 50`)
```sql
select c, id, title, concat_ws('+', case when not s then 'source' end, case when not l then 'license' end, case when not r then 'revision' end) missing
from u where not (s and l and r)
order by case c when '5_articles' then 0 when '1_books' then 1 else 2 end, title;
```

## 6. Cycle 5 — 「도출 불가」 표식을 별도 집계 (사용자 결정 2026-11-12)

백필(`lineage-backfill-20261112.sql`, 적용) 뒤에도 기존 레코드로 도출할 수 없는 값은 지어내지 않고 `lineage-underivable-markers-20261112.sql`(미적용 · Team Lead 승인 대상)이 이유와 함께 표식한다. 감사는 표식 행을 **완전으로 조용히 세지 않는다** — 세 갈래로 나눈다.

| 분류 | 정의 |
|---|---|
| `complete` | 출처 · 권리 · 개정 세 축이 실제 값으로 모두 있음 |
| `complete_documented_gap` | 실제 값이 없는 축이 있으나 **모두** `lineage.*_status='underivable'` 로 이유가 기록됨(값은 비어 있는 그대로) |
| `missing` | 실제 값도 표식도 없는 축이 하나 이상 |

축 판정 변경(단어 세트 · 도서만; 3~5 클래스는 §5-2 그대로):
- 세트 출처: `source_run_id` 또는 `curation_query.lineage.run_ref`(2026-11-12 전방 기록 — 마이그레이션 `20261112150000_lineage_forward_required`) · 표식 `source_run_id_status`.
- 세트 권리: `source_attributions` 비어 있지 않음 · 표식 `source_attributions_status`(블루프린트 49).
- 도서 개정: `source_fetched_at` 또는 `curation_metadata.lineage.revision_hash`(백필 D — 장 해시 결합).
- 도서 수집 시각(`f`, 새 축): `source_fetched_at` · 표식 `source_fetched_at_status`. 표식 전에는 비어 있는 271권이 `missing` 으로 남는다(조용히 완전 처리하지 않음).

### 6-1 CTE 교체 (§5-2 의 `b` · `w` 를 바꾸고 `u` 에 `g` 열 추가)
```sql
b as (select id::text id, title,
        (coalesce(source_id,'')<>'' or coalesce(source_url,'')<>'') s, false sg,
        (coalesce(license,'')<>'' and copyright_safe_in_kr is true) l, false lg,
        (source_fetched_at is not null or coalesce(curation_metadata->'lineage'->>'revision_hash','')<>'') r,
        false rg,
        (source_fetched_at is not null) f,
        coalesce(curation_metadata->'lineage'->>'source_fetched_at_status'='underivable', false) fg
      from library_books where status='published'),
w as (select id::text, title,
        (source_run_id is not null or coalesce(btrim(curation_query->'lineage'->>'run_ref'),'')<>'') s,
        coalesce(curation_query->'lineage'->>'source_run_id_status'='underivable', false) sg,
        (jsonb_typeof(source_attributions)='array' and jsonb_array_length(source_attributions)>0) l,
        coalesce(curation_query->'lineage'->>'source_attributions_status'='underivable', false) lg,
        (version is not null) r, false rg, true f, false fg
      from shared_word_sets where is_published),
-- au · ci · ar 는 §5-2 그대로 두고 select 목록에 `sg=false, lg=false, rg=false, f=true, fg=false` 를 넣어 열을 맞춘다
```
(§5-2 의 `au`/`ci`/`ar` 정의에서 `s`,`l`,`r` 뒤 순서를 `s, sg, l, lg, r, rg, f, fg` 로 맞춘다.)

### 6-2 집계
```sql
select c, count(*) total,
  count(*) filter (where s and l and r and f) complete,
  count(*) filter (where (s or sg) and (l or lg) and (r or rg) and (f or fg) and not (s and l and r and f)) complete_documented_gap,
  count(*) filter (where not ((s or sg) and (l or lg) and (r or rg) and (f or fg))) missing,
  count(*) filter (where not s and sg) gap_source, count(*) filter (where not l and lg) gap_rights,
  count(*) filter (where not f and fg) gap_fetched_at
from u group by c order by c;
```

### 6-3 표식 적용 후 기대값(2026-11-12 read-only 실측 기반 예측 — 적용 후 6-2 로 재측정해 대조한다)

| 클래스 | 노출 | complete | complete_documented_gap | missing |
|---|---:|---:|---:|---:|
| 1 도서 | 303 | 32 | 271 (수집 시각 공백 · 개정은 revision_hash) | 0 |
| 2 단어 세트 | 10,857 | 0 | 10,857 (run 공백 10,857 · 그중 권리 공백 49) | 0 |
| 5 연습 지문 | 9,645 | 9,642 | 0 | 3 (`content_hash` 누락 — 표식 대상 아님) |

표식 SQL 기대 건수: 세트 `source_run_id` 11,311(공개 10,857 + 비공개 454) · 블루프린트 권리 49 · 도서 `source_fetched_at` 363(published 271 · archived 82 · ready 9 · failed 1). 블루프린트 49 추적: 생성 기록(generated_by · blueprint · recipe.population)은 있으나 단어 목록 태그·내부 사전 모집단에 출처·라이선스 레코드가 없어 `source_attributions` 를 채우지 않음(추적 정보는 `lineage.traced_generation` 에 보존).
