# 공용 단어장 권리 기록·재공개 준비 (2026-11-12)

> 상태: **준비만 — DB 미적용.** 판정은 `ai_review:claude`(AI 검토)이며 법률 자문이 아니다. 불명확은 비공개를 유지한다.
> 기계 판독 정본: [vocab-shelf-rights-20261112.attributions.json](./vocab-shelf-rights-20261112.attributions.json)

## 1. 대상

2026-11-12 비공개된 서가 세트 **55건**(DB 실측):
- 청사진 세트 49 — `curation_query.c102_unpublished = '20261112:no-rights-record'`
- themed(도서 코퍼스) 6 — `curation_query.c8_unpublished = '20261112:no-run-ref'`
- 참고: 같은 `c8` 표식의 도서 챕터 세트 7건(`book-…-ch-*`, 단어 1~2개)은 서가 대상이 아니라(`category=library_book`) 이 문서 범위 밖. 단어 1~2개라 재공개를 권하지 않는다.
- 구독: 55건 중 5건에 구독 6개. 재공개 SQL 은 구독 행의 `set_id` 만 새 판으로 옮긴다(삭제 0).

## 2. 자료별 권리 판정

| 자료(태그/모집단) | 원자료 저작자 · 원문 | 가공 데이터와의 관계 | 라이선스 | 상업 이용 | 수정·재배포 | 의무 | 판정 | 근거 URL |
|---|---|---|---|---|---|---|---|---|
| `ngsl_1.2` | Browne · Culligan · Phillips, New General Service List 1.2 | 목록에서 표제어 선별·재배열. 뜻·예문은 Vocaflow 사전 | CC BY-SA 4.0 | 허용 | 허용(파생물은 BY-SA 로) | 저작자·라이선스 표시, 변경 표시, **동일조건(SA)** | NEEDS_ATTRIBUTION_SHARE_ALIKE | https://www.newgeneralservicelist.com/new-general-service-list · https://creativecommons.org/licenses/by-sa/4.0/ |
| `nawl_1.2` | 같은 저자, New Academic Word List 1.2 | 같음 | CC BY-SA 4.0 | 허용 | 허용(SA) | 같음 | NEEDS_ATTRIBUTION_SHARE_ALIKE | 위 NGSL 페이지(Special Purpose 목록) · 저장소 `packages/library-pipeline/data/ngsl/LICENSE.md` |
| `moel_1.0` | Chartrand & Dilenschneider, Medical Oral English List 1.0 (2025) | 같음 | CC BY-SA 4.0 | 허용 | 허용(SA) | 같음 | NEEDS_ATTRIBUTION_SHARE_ALIKE | https://www.newgeneralservicelist.com/medical-oral-english-list |
| `kcurr2022_0/1/2` | 교육부, 2022 개정 영어과 교육과정 기본 어휘(고시 제2022-33호 [별책 14] pp.254-290) | 별표 등급별 3분할 후 선별 | 저작권법 제7조 제2호(국가의 고시) 비보호 | 허용 | 허용 | 없음(출처는 표시함) | CONFIRMED_OK | https://www.law.go.kr/법령/저작권법 · https://korea.legal/wiki/저작권법-제7조/ · 출처 표기 `supabase/migrations/20260826140000_curriculum_bands.sql` |
| `dictionary` · `except` 모집단 | Vocaflow 자체 선정(청사진 규칙) — 외부 목록 아님 | 자체 편집물. 관계어 일부는 WordNet 3.1 | 자체 + WordNet License | 허용 | 허용 | WordNet 저작권 고지 | CONFIRMED_OK | `lib/vcb/compose/blueprints.ts` · https://wordnet.princeton.edu/license-and-commercial-use · `docs/DATA_ATTRIBUTION.md` |
| `roots` 모집단 | Vocaflow 자체 작성 어근 인벤토리(라틴·그리스 어근 = 사실 정보) | 자체 매핑 | 자체 | 허용 | 허용 | 없음 | CONFIRMED_OK | `scripts/dict/data/word-roots-seed.json` · `scripts/dict/roots-seed.mjs` |
| corpus: Pride and Prejudice | Jane Austen(1817 사망), Project Gutenberg #1342 | 원문에서 낱말 추출·선별 | Public Domain(한·미 모두 만료) | 허용 | 허용 | 없음 | CONFIRMED_OK | https://www.gutenberg.org/ebooks/1342 · `library_books.license` |
| corpus: Pinocchio · Aesop's Fables(Standard Ebooks) | 원저자 PD, **영어 번역자** 사망 연도 미확인 | 번역문에서 낱말 추출 | 「U.S. Public Domain」만 기록 | 미확인(한국) | 미확인 | — | UNCLEAR | `library_books.license` · 한국 보호기간은 번역자 사망 연도에 달림 |
| `topics` 모집단 | `dictionary_categories` 주제 트리 — 마이그레이션 주석 「Oxford Topic 기반」 외부 시드, 출처 표기를 일부러 지움(20260504160708) | 단어↔주제 매핑 29,339건 자체가 외부 분류일 수 있음 | 미확인 | 미확인 | 미확인 | — | UNCLEAR | `supabase/migrations/20260504154153_add_dictionary_categories.sql` · OUP 목록은 상업 이용에 라이선스 계약 사례(https://mynewsdesk.com/uk/oxford-university-press/news/oxford-university-press-signs-licensing-agreement-with-south-korean-app-developer-445209) |
| `exam_items`(kice_csat) | 한국교육과정평가원 수능 영어 문항 | 출제 낱말 빈도(사실)만 사용, 문장 미수록(실측 source_sentence 0) | **기록 충돌**: DB 는 공공누리 1유형, 분쟁조정 사례는 4유형(상업 금지·변경 금지) | 불명 | 불명 | — | UNCLEAR | https://www.data.go.kr/odmc/trublMdat/mdatCase/board.do?id=50 · `frequency_data_sources.source_key='kice_csat'` |
| `csat-prep-core-2k` | **미확인** — DB 가 스스로 「vendor placeholder — 출처 미확정」 | 목록 전체 | 「fair-use」 자기 표기(근거 없음) | — | — | — | NOT_OK | `frequency_data_sources.citation`(source_key='csat-prep-core-2k') |

### CC BY-SA(동일조건변경허락) 영향
NGSL·NAWL·MOEL 로 고른 세트의 **표제어 목록**은 원 목록의 각색물이 되어 CC BY-SA 4.0 으로 내놓아야 한다(제3자가 그 목록을 같은 조건으로 재이용할 수 있어야 함, 이를 막는 기술적 제한 금지). 뜻·예문 등 Vocaflow 고유 필드까지 SA 로 묶이는지는 「모음(collection)」 대 「각색」 판단이 필요하다. 그래서 이 네 세트는 **사용자가 SA 의무를 받아들일 때만**(`accept_share_alike: true`) 재공개 대상이 된다. 지금은 false 라 비공개 유지.

## 3. 세트별 결과(55)

| 결과 | 수 | 세트 |
|---|---|---|
| 재공개 후보(전 자료 CONFIRMED_OK) | **27** | dictionary 15: cat-antonym · cat-collocation · cat-facet-500 · cat-level-v1-v3 · cat-level-v4-v7 · cat-level-v8-v10 · cat-mnemonic · cat-phrasal · cat-polysemy · cat-pos-verbs · cat-rhyme · cat-synonym · cat-word-family · confusable-pairs-300 · facet-ladder-300 / except 4: cat-uncovered-600 · -v1 · -v2 · -v3 / roots 1: cat-etymology-1500 / kcurr 3: cat-curriculum-elem · -mid · -high / Pride 4: cat-book-pride · cat-chapter-pride-1-3 · recycle-pride-1-5 · unlock-pride-and-prejudice |
| 조건부(SA 수락 필요) | 4 | cat-day-30 · cat-freq-2k(ngsl) · cat-academic-nawl · cat-domain-medical(moel) |
| 비공개 유지 | 24 | topics 18(cat-topic-*) · kice 3(cat-kice-blank · -long · -purpose) · cat-csat-core(NOT_OK) · cat-recycle-pinocchio · cat-unlock-fables |

후보라도 재조립 결과가 비거나 채점 미달이면 SQL 에서 빠진다(드라이런 보고에 사유). `except` 세트는 「현재 공개 세트에 없는 낱말」이라 적용 시점의 공개 상태에 따라 낱말이 달라진다.

## 4. 출처 기록(source_attributions) 모양

세트마다 자료 키별 객체 하나(정본 JSON 의 `sources.<key>` + 아래):
`{ kind, source, title, author, license, license_url, url, commercial_use, modification, redistribution, obligations[], modified, modification_note, rights_basis, attribution_text, rights_status: confirmed|attribution_required|attribution_required_share_alike, reviewed_at, reviewed_by: "ai_review:claude", rights_record }`

## 5. 재공개 방법 — 진짜 run_ref

`scripts/vcb/rights-republish.mts`(C7 `c7-themed-republish.mts` 일반화, 커밋 724bba774 를 이 브랜치로 가져옴)가 저장 레시피로 컴포저 드라이런을 다시 돌려 새 판을 만든다. 새 판의 `curation_query.lineage.run_ref = compose:<slug>:v<n>:<시각>`(컴포저 발행과 같은 형식).

생성 SQL 의 동작(세트마다 DO 블록 하나):
- 옛 판이 **비공개 + 2026-11-12 표식 + 미처리**일 때만 진행(아니면 건너뜀 → 재실행 멱등). version 이 생성 때와 다르면 예외로 중단.
- 새 버전 `shared_word_sets` INSERT 1(is_published=true · parent_version_id=옛 id · source_attributions · republish_marker=`rights_republish_20261112`) + `shared_words` INSERT n.
- 구독: `user_word_set_subscriptions.set_id` 만 새 판으로(같은 사용자가 이미 새 판 구독이면 옛 행을 지우지 않고 충돌 기록). `learning_records`·`vocabularies` 는 손대지 않는다. 옛 판·옛 단어 삭제 0.
- 대상 행 수: 후보 27 → 새 세트 행 ≤27, 단어 행은 드라이런 보고의 after_count 합.

**실행(DB 읽기만 — 서비스 키가 필요해 사용자가 실행):**
```
! npx tsx --tsconfig apps/web/tsconfig.json scripts/vcb/rights-republish.mts --env-file apps/web/.env.local
```
결과: `docs/final/review/vocab-shelf-rights-20261112.dryrun.json`(세트별 판정·diff·채점) · `…20261112.sql`(미적용). SQL 은 SHA-256 과 함께 대화에서 승인받은 뒤 한 번의 `execute_sql` 로 적용한다.

**되돌리기(적용 후 필요 시):**
```sql
-- 구독 원위치 → 새 판 비공개 → 옛 판 표식 정리(삭제 0)
UPDATE public.user_word_set_subscriptions s SET set_id = n.parent_version_id
  FROM public.shared_word_sets n
 WHERE s.set_id = n.id AND n.curation_query->>'republish_marker' = 'rights_republish_20261112'
   AND n.curation_query->'republish_moved_subs' ? s.user_id::text;
UPDATE public.shared_word_sets SET is_published = false, subscriber_count = 0
 WHERE curation_query->>'republish_marker' = 'rights_republish_20261112';
UPDATE public.shared_word_sets o SET curation_query = o.curation_query - 'superseded_by' - 'superseded_marker',
       subscriber_count = (SELECT count(*) FROM public.user_word_set_subscriptions s WHERE s.set_id = o.id)
  FROM public.shared_word_sets n
 WHERE n.parent_version_id = o.id AND n.curation_query->>'republish_marker' = 'rights_republish_20261112';
```
(옛 판은 원래 비공개였으므로 다시 공개하지 않는다.)

## 6. 학습자 화면 출처 표시

이전에는 서가가 `source_attributions` 를 읽지 않았다. 이번에 판권면(`VocabColophon`)에 「자료 출처」를 더했다 — 자료명(링크)·저작자·라이선스(링크)·권리 상태·가공 여부. `rights_status` 가 검토 완료 값이 아닌 기록은 **출처처럼 그리지 않고** 「권리 검토가 끝나지 않은 출처 기록 N건 — 이용 허락의 근거로 표시하지 않습니다」로만 알린다.

## 7. 사용자 판단이 필요한 것

1. **CC BY-SA 수락 여부**(NGSL·NAWL·MOEL 4세트) — 표제어 목록을 CC BY-SA 4.0 으로 내놓는 의무.
2. **kcurr2022 = 저작권법 제7조 제2호 비보호** 판단 확인(AI 판정 CONFIRMED_OK, 법률 검토 아님).
3. `topics` 주제 트리의 실제 원천(외부 시드 파일·계약) — 확인되면 18세트 재판정.
4. KICE 이용조건(1유형 vs 4유형) — DB `frequency_data_sources` 기록 정정 포함.
5. Standard Ebooks 번역자(Pinocchio, Aesop V. S. Vernon Jones) 사망 연도.
6. 스크립트 실행(`!` 명령) 후 SQL 승인.

공통 위험(세트 밖): `shared_dictionary.source='imported'` 34,706행의 원 시드 출처가 기록돼 있지 않다(필드 단위 `field_provenance` 만 일부 — 예: synonyms 18,025행 wordnet-3.1, 6,401행 null). 모든 공개 세트의 뜻·관계어가 이 사전에서 오므로 별도 점검 대상이다.
