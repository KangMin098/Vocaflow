# V-Level 한국 기준선 — 시험 요구선 실측과 학년 가정 목록

> 2026-12-05 실측. 재현: `node --tls-max-v1.2 scripts/curriculum/exam-coverage.mjs > <dir>/exam-coverage.out.json` → `node scripts/curriculum/exam-coverage-tabulate.mjs <dir>` (읽기 전용).
> 학습자 화면에 내는 기준선은 `vocaflow_levels` 의 `kr_reality_line`(기본 경로) · `kr_advanced_line`(영어유치원 경로) · `kr_exam_line`(시험 요구선)이다. 교육과정 기준선 `kr_public_line` 은 어드민 참고용이다. V0~V5 의 경로 줄은 잠정값(실측 전).
> 결론: 측정이 `kr_exam_line` 값(자 A · 찾은 낱말 분모)과 일치해 컬럼은 고치지 않았다. 읽히는 칸 95% = V6(모든 시험), 편한 칸 98% = V7(고1 학평·수능) / V8(고2·3 학평·모평).
> `compute_book_coverage` 방식과의 관계: 도서·글의 `lexical_coverage` 는 사전 칸이 정해진(classified_by 있음) 낱말만 분모로 쓴다 — 아래 「찾은 낱말 분모」와 같은 규칙이다(`readable_from_cov`, 칸 1~10).

## 무엇을 쟀나
- 대상: `csat_items.passage` 3,714편 전부(지문 있는 문항). 시험 종류·학년은 `csat_exams.kind`(hakpyeong · mock · suneung) · `grade`(학평 1·2·3, 모평·수능 3)로 나눴다. 읽기 문항(in_scope · no ≥ 18)만 거른 집합은 위 3,714편과 같다(차이 0).
- 표제어 대응: RPC `textfit_resolve_levels` = `resolve_dict_headword`(archived 제외 · meaning_ko 있음 · classified_by 있음 → 정확 일치 → `inflected_forms` → 규칙 굴절 → 파생 접미사 → 영·미 철자). 사전 칸 값은 `shared_dictionary.v_level` 그대로.
- 누적 커버리지(V) = 칸 ≤ V 인 토큰 수 / 분모. 분모 두 가지: **찾은 낱말만**(기존 vocab-load 방식) · **전체 토큰**(못 찾은 6%를 분모에 넣음, 고유명사·숫자 포함이라 비관적).
- 자 셋:
  - **A 기능어 포함** — 모든 영어 토큰(축약형 분해). 기존 주장이 쓴 자로 보인다.
  - **B 기능어 제외** — A 에서 `story/measure-lexicon.ts` 의 FUNCTION_WORDS(158어)를 뺀 것.
  - **C 앱 토크나이저** — `tokenizeText`(불용어 65개·비어휘 제외) = `scripts/csat/vocab-load.mjs`·`vocab-load-data.json` 과 같은 자.
- ⚠ `readability.ts`(packages/library-pipeline/src/textbook)는 Flesch-Kincaid 학년 자이지 어휘 커버리지 자가 아니다. 「정본 자(기능어 제외)」는 `scripts/csat/measure-band-rulers.mts`(CEFR 합의: 어휘 80백분위 + Flesch)의 이름이며 커버리지를 내지 않는다. 그래서 B 는 FUNCTION_WORDS 로 새로 만든 자다 — 정본 자와 같은 것이 **아니다**.

## 기존 주장 재현 (자 A · 찾은 낱말 분모)
| 주장 | 재측정 | 판정 |
|---|---|---|
| 고1 학평 V5 94.6 / V6 97.3 / V7 98.5 | 94.4 / 97.2 / 98.5 | 재현(±0.2) |
| 수능 V6 96.2 / V7 98.1 | 96.1 / 98.0(98.05) | 재현(±0.1) |

## 표 1 — 자 A, 분모 = 찾은 낱말 (기존 주장과 같은 방식)
| 시험 | 지문 | 토큰 | 못 찾음 | V3 | V4 | V5 | V6 | V7 | V8 | V9 | 95% 도달 | 98% 도달 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 학평 고1 | 980 | 154,391 | 6.3% | 84.5 | 89.8 | 94.4 | 97.2 | 98.5 | 99.2 | 99.8 | V6 | V7 |
| 학평 고2 | 980 | 168,889 | 6.4% | 82.7 | 88.1 | 92.9 | 96.1 | 97.9 | 98.9 | 99.6 | V6 | V8 |
| 학평 고3 | 952 | 172,387 | 6.5% | 81.2 | 86.8 | 91.7 | 95.4 | 97.3 | 98.6 | 99.5 | V6 | V8 |
| 모평 고3 | 420 | 75,755 | 6.1% | 80.7 | 86.7 | 92.2 | 95.7 | 97.4 | 98.7 | 99.5 | V6 | V8 |
| 수능 | 382 | 68,466 | 6.2% | 81.2 | 87.2 | 92.6 | 96.1 | 98.0 | 99.3 | 99.8 | V6 | V7 |

## 표 2 — 자 B(기능어 제외), 분모 = 찾은 낱말
| 시험 | 토큰 | 못 찾음 | V4 | V5 | V6 | V7 | V8 | V9 | 95% | 98% |
|---|---|---|---|---|---|---|---|---|---|---|
| 학평 고1 | 80,540 | 5.5% | 80.9 | 89.3 | 94.7 | 97.2 | 98.4 | 99.5 | V7 | V8 |
| 학평 고2 | 88,754 | 5.8% | 77.7 | 86.7 | 92.6 | 96.1 | 98.0 | 99.3 | V7 | V9 |
| 학평 고3 | 90,689 | 6.1% | 75.1 | 84.4 | 91.2 | 94.9 | 97.3 | 99.1 | V8 | V9 |
| 모평 고3 | 40,813 | 5.3% | 75.7 | 85.6 | 92.1 | 95.3 | 97.6 | 99.1 | V7 | V9 |
| 수능 | 36,675 | 5.9% | 76.4 | 86.2 | 92.7 | 96.4 | 98.6 | 99.7 | V7 | V8 |

기능어를 빼면 요구선이 **한 칸(V6→V7) 위**로 간다. 같은 칸에서 A 가 B 보다 높다(V4 +9~12%p · V5 +5~7%p · V6 +2.5~4%p · V7 +1~2.5%p, 위 표 1·2 비교). 원인(기능어가 낮은 칸에 몰린다)은 추정이며 칸별 기능어 비중은 따로 재지 않았다.

## 표 3 — 자 C(앱 토크나이저), 분모 = 찾은 낱말
| 시험 | V5 | V6 | V7 | V8 | 95% | 98% |
|---|---|---|---|---|---|---|
| 학평 고1 | 90.1 | 95.1 | 97.4 | 98.6 | V6 | V8 |
| 학평 고2 | 87.6 | 93.1 | 96.3 | 98.1 | V7 | V8 |
| 학평 고3 | 85.5 | 91.9 | 95.3 | 97.5 | V7 | V9 |
| 모평 고3 | 86.3 | 92.4 | 95.4 | 97.6 | V7 | V9 |
| 수능 | 86.9 | 93.0 | 96.5 | 98.7 | V7 | V8 |

## 표 4 — 분모 = 전체 토큰(못 찾은 6%도 분모)
- 자 A: 어느 시험도 V11 까지 95% 에 못 닿는다(V9 93.1~93.7%). 못 찾은 토큰(고유명사·숫자·사전에 없는 낱말)이 천장을 만든다.
- 자 C(앱): 학평 고1 은 V8 에서 95%(95.5), 나머지는 V9. 98% 는 V11 까지 없다.
- 이 분모는 사전 갭 때문에 「칸 설계」보다 「사전 완성도」를 잰다. S2 에서 자를 통일할 때 분모 규칙을 먼저 정해야 한다(권고: 찾은 낱말 분모 + 못 찾은 비율을 별도 표기).

## 표 5 — 사전 칸별 누적 (shared_dictionary, archived 제외, 실측 2026-12-05)
V1 893 · V2 2,153 · V3 2,995 · V4 3,984 · V5 6,039 · V6 9,007 · V7 12,995 · V8 16,810 · V9 26,521 · V10 32,579 · V11 50,763 (V0 = 0). 문서 주장값과 일치.

## 해석 · 한계
- 요구선(자 A, 문서와 같은 자): 읽히는 칸 95% = **V6**(모든 시험), 편한 칸 98% = **V7**(고1 학평·수능) / **V8**(고2·3 학평·모평). 자 B 로는 읽히는 칸 V7, 편한 칸 V8~V9.
- 어느 자를 정본으로 할지는 결정이 필요하다 — 학습자에게 말하는 「단어의 95%를 안다」는 기능어도 아는 단어로 세는 A 가 직관과 같고, 비교 대상(도서 `compute_book_coverage` 는 추출 어휘 기반)은 B 에 가깝다. 두 자의 차이를 숨기지 말 것.
- 사전에서 못 찾은 비율이 6%라 수치는 「찾은 낱말」 조건부다. 고유명사 분리 규칙은 적용하지 않았다.
- 학년 라벨은 시험 종류별 `csat_exams.grade` 그대로. 학평 고1 이 「고1 학습자가 풀 지문」인지는 별개의 가정이다.
- 재현: `cd 저장소루트; node --tls-max-v1.2 scripts/curriculum/exam-coverage.mjs > out.json; node scripts/curriculum/exam-coverage-tabulate.mjs <dir>`. 읽기 전용(RPC·SELECT), DB 쓰기 없음.

## 코드·DB 에 박힌 「V-Level ↔ 학년」 가정

기준 = 새 줄(V3 초4~5 · V4 초6~중1 · V5 중2~3 잠정 · V6 고1 · V7 고2~3 · V8 고3 상위). 교재 쪽 상수(#1~#6)와 `quiz_target_per_chapter`·`derive_learner_stage` 는 이번 범위에서 바꾸지 않는다(기록만). #13 은 2026-12-05 S6-D2 로 해소.

| # | 위치 | 현재 값 | 근거(코드 주석 기준) | T0·새 줄과 |
|---|---|---|---|---|
| 1 | packages/library-pipeline/src/textbook/level-chart.ts:40 `V_TO_MARKET_BUCKET` | V1·2→초6, V3·4→중1, V5→고1, V6→고2, V7·8·9→고3 | 시중 교재 79종 지문 어수 버킷(:30-:39 2026-09-01 V7~9 를 고2→고3 으로 옮김) | **어긋남**. 새 줄은 V5 중2~3 · V6 고1 · V7 고2~3 인데 표는 한 학년 위(V5=고1, V6=고2, V7=고3). 의미는 「그 칸 지문의 시장 길이창」이라 학습자 학년과 같은 말은 아니나 이름이 같은 사다리를 쓴다 |
| 2 | 같은 파일 :60 `MARKET_BUCKET_BORROWED` | 초6·중1 은 이웃에서 빌린 값 | 표본 얇음 | V1(7세~초1)이 초6 규격으로 재어짐 — 새 줄과 3~5학년 차(주석이 이미 경고) |
| 3 | scripts/textbook/market-benchmark.mjs:70 `V_TO_BUCKET`, :361 `BAND_SCHOOL`(v≤2 초등 · ≤4 중등 · 그 외 고등) | #1 과 같은 표 | level-chart.ts 와 동일하다고 주석 | **어긋남**(#1 과 같은 사본 · 두 사본이 갈릴 위험은 주석이 명시) — V5 를 「고등」, 새 줄은 중2~3 |
| 4 | packages/library-pipeline/src/textbook/compose-unit.ts:273 `marketPassageWindow`, source-requirements.ts:114, type-spread.ts:43·128·146 | #1 표를 읽음(자체 값 없음) | 정본=#1 | #1 따라감 |
| 5 | packages/library-pipeline/src/textbook/assemble-unit.ts:211 `SCHOOL_BAND_MAX_V = 4` (:139 주석「V1~V4 는 초6~중1」, :214 `blockedByLevel`) | V≤4 는 CEFR 상한 B1 | 교재 지문 FK·CEFR 실측(:125-:139) | 부분 일치. V4=초6~중1 은 새 줄 V4 와 같다. 다만 「V5 부터 고1」(:211 주석)은 새 줄(V5=중2~3)과 어긋남 |
| 6 | 같은 파일 :194 `UPPER_BAND_MIN_V = 6`, :195 `UPPER_BAND_MAX_CEFR='C1'`, :188 `HIGH_BAND_MAX_CEFR='B2'`(V5) | V5=고1 상한 B2 · V6+ 상한 C1 | 2026-09-24 기출 802편 CEFR 실측으로 확정(사용자 승인) | CEFR 기준이라 학년 직접 비교 불가. 「V6 부터 수능이 싣는 수준」은 T0(V6=읽히는 칸)과 같은 방향 — 일치 |
| 7 | packages/library-pipeline/src/textbook/series.ts:163~312 `SERIES_SPINE[].schoolBand` (V1 초등 저학년, V2 초등 고학년, V3 중학 1-2학년, V4 중학 3학년, V5 고1, V6 고2, V7 고3 / 수능 상위) · vocab/series.ts:7 | `vocaflow_levels.korean_school` 복사 | :16 「학령 사다리 = vocaflow_levels」 | **어긋남** V3(초4~5 vs 중1-2)·V4(초6~중1 vs 중3)·V5(중2~3 vs 고1)·V6(고1 vs 고2)·V7(고2~3 vs 고3). 단 korean_school 은 이번에 안 바꾸므로 코드는 그대로 읽는다(S1 범위 결정) |
| 8 | DB textbook_volume_renders.school_band (22행, band 1~7 → 초등 저학년·초등 고학년·중학 1-2학년·중학 3학년·고1·고2·고3 / 수능 상위, 각 3행·V1만 1행) | #7 문자열의 사본 | SERIES_SPINE 에서 기록 | #7 과 같음. 렌더 시점 스냅샷이라 값이 낡아도 소급 변경하지 않음 |
| 9 | apps/web/src/lib/csat/map/curriculum.ts:47-48,136 `SchoolBand`(elementary·middle·high) | 학습자 학교급 라벨 3개 | — | **무관**: V 와의 매핑 없음(V/학년 숫자 grep 0건) |
| 10 | DB `quiz_target_per_chapter(v)` | V≤1→3, ≤3→4, ≤5→5, 6→6, 7→7, 8→8, 9→9, 그 외 10 | 함수 본문에 근거 없음 | 무관(학년 표기 없음). 칸 문턱만. T0 와 충돌 근거 없음 |
| 11 | DB `derive_learner_stage` + `csat_stage_gates` | coverage 게이트의 필요 V = `LEAST(단계번호×2, 9)`: S1→V2, S2→V4, S3→V6, S4→V8 (gate 의 threshold 값 .98/.95/.90/.85 는 **판정에 쓰이지 않고** `current_v_level ≥ reqv` 만 본다) | 노트: S1 「입문 다독 — 거의 전부 기지어」 .98, S2 .95 「자동화 다독 i+1」, S3 .90, S4 .85 | **어긋날 가능성**. 문서상 S2 의 95% 를 V4 로 환산하지만 T0 에서 시험 지문 95% 는 V6. 다독(비시험 텍스트) 기준이면 별개라 단정 못 함 — 지문 종류 미확인. 또 threshold 컬럼이 죽은 값 |
| 12 | DB `calculate_user_v_level_from_mastery` | 칸별 stability≥7 비율 ≥0.80 = comfort, ≥0.20 = growth, 제안 = 최고 comfort 칸+1 | — | 무관(학년 없음) |
| 13 | DB `auto_promote_v_level_for_user` / `cron_auto_promote_all_users` | current_v_level 0 이면 「진단 미완료」로 승급 차단, i+1 칸 최근 30일 mastered ≥20 단어 | 본문 주석 | 학년 가정 없음. **V0 = 미진단 가정**은 S6-D2(v_level_diagnosed_at)에서 처리할 대상 |
| 14 | DB `sync_cefr_from_v_level` | profile 의 cefr 를 `vocaflow_levels.cefr_min` 에서 동기화 | — | 무관(새 컬럼 안 읽음) |
| 15 | DB 기타 숫자 문턱: `_extract_composite_score`(v_level BETWEEN 6 AND 9 / =10 / =11 / <6), `analyze_book_vrl`(>=8), `select_book_chapter_vocab`(>=6), `extract_vocabulary_for_user`(<11) | V 문턱 | **본문 미독**(정규식으로 문턱만 확인) | 미확인. 학년 표기는 없으나 「V6 이상=고난도」류 암묵 가정 가능성 |
| 16 | 주석·라벨 속 학년: apps/web/src/components/library/textbooks/ShelfControls.tsx:439(「V3 이 중1-2」), lib/library/recommend-books.ts:40·68·133(「고1(V5)」), published-book.ts:42, i-plus-one.ts:111, components/library/browse/BookFilterBar.tsx:48, textbook/rung-mix.ts:6 | 대부분 코드 주석(2026-08-30 실측 서술) | 과거 실측 | 주석 상 「고1=V5」 · 「중1-2=V3」 — 새 줄(V5 중2~3, V6 고1, V3 초4~5)과 **어긋남**. ShelfControls:439 는 사용자에게 보이는 문구일 수 있음(확인 필요) |
| 17 | DB vocaflow_levels 기존 값(korean_name/korean_school/age_range): V5 「고1 모의 / 수능 5-6등급」, V6 「고2 모의 / 수능 3-4등급」, V7 「수능 1-2등급 / 고3 만점」 | 설계 시 정한 라벨 | — | 어긋남(새 줄 V6=고1 · V7=고2~3). 이번 S1 은 바꾸지 않음 — 새 컬럼으로 병기 |

못 한 것: apps/web 전체의 「V 숫자 ↔ 학년」 문자열을 전수 훑지 않았다(위 grep 은 `학년 … V숫자` / `V숫자 … 학년` 패턴 한정). pg_proc 본문은 위 4개 + sync_cefr 만 직접 읽었다.

## 그림책의 자 (2026-12-05 검수 판정 A)

짧은 그림책(25~418낱말)은 낱말 하나가 1~5%p 라 95% 자가 성립하지 않는다. 그래서 그림책은 따로 잰다.

- **대상**: 출처·형식이 그림책(`source in (storyweaver, book_dash, gdl)` 또는 `is_picture_book`) **이고** 본문 600낱말 미만. 그 밖의 책·글은 95% 자(`readable_from_cov`) 그대로.
- **그림책 읽히는 칸** = 다음을 모두 채우는 가장 낮은 칸 g(V0~V11):
  1. 명사·의성어를 뺀 토큰(기능어·동사·형용사·부사)의 커버리지 ≥ 95% — 문장틀이 읽힌다.
  2. g 에서 모르는 낱말(사전 v_level > g)의 **종류 수 ≤ 5** 이고 전부 명사·의성어 — 그림이 받쳐 준다.
- **품사**: `shared_dictionary.primary_pos` — `noun`·`interjection` 을 명사·의성어로 센다. 품사가 없으면 「명사 아님」(보수적).
- **저장**: `readable_from_v` 같은 열 + `readable_method`('coverage95' | 'picture_book') · `new_words_at_readable`(SQL `20261205260000_readable_method.sql`, 승인 대기). 저장값 갱신은 상식 점검표 통과 뒤.
- **표기**: 「V2부터 읽혀요 · 그림과 함께 새 낱말 4개」(`readableLabelWithMethod`).
- **정의 정본**: `apps/web/src/lib/library/readable-level.ts` `isPictureBook` · `pictureBookReadableFromV`. SQL 짝 `compute_book_readable_picture(p_book_id)`.
- **첫 측정(2026-12-05)**: 상식 점검 **실패** — 막는 낱말이 명사가 아니라 동사·형용사(giggle·jump·shout·yell·hug·glow)다. 책별 막는 낱말은 아래 표.

| 책 | 95% 자 | 그림책 자 | 막는 비명사(V3) |
|---|---|---|---|
| When Will Amma Be Back? | V8 | V6 | yell excitedly shout feed |
| Leela Learns to Ride! | V6 | V5 | rid |
| Angry Akku | V6 | V7 | sip pinch breathe scream hug jump |
| Goodnight, Tinku! | V6 | V9 | glow murmur yawn stroll jump hug |
| Get Down, Rocky! | V9 | V9 | bleat yell beg giggle jump shout |
