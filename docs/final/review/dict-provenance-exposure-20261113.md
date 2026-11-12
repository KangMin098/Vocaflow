# 출처 미확인 사전 데이터 — 학습자 노출 경로 (2026-11-13 실측)

`shared_dictionary` 의 `source in ('imported','kice-orphan')` 행(34,706 + 21 = 34,727, 출처 기록 없음)이 학습자에게 닿는 경로.
표현 데이터 = 뜻(`meaning_ko`·`meanings_ko`·`senses`)·예문(`example_en`·`example_ko`)·동의어·반의어·연어·학습 설명·기억법.

## 1. 수치 (dev DB 실측, 읽기 전용)

| 경로 | 규모 | 처리 |
|---|---|---|
| 서가 공개 후보 31 단어장 | 5,272 낱말 | **1차 — 자체 독립 작성으로 대체**(`scripts/vcb/authored-dict/`) · 대체 전 공개 금지(`rights-republish.mts` 게이트) |
| 이미 공개된 단어장 7,418개(도서 챕터 세트 등)의 `shared_words` | 450,714행 중 **96,056행**이 사전 imported 뜻과 같은 문자열 · 낱말 14,097개 | 2차 — 사전 대체 후 해당 세트 재생성 필요(별도 승인) |
| 학습자 개인 단어장 `vocabularies` | 1,688행이 imported 낱말 | 학습자 소유 데이터 — 변경하지 않는다(뜻 표시는 사전 조인 경로가 대체되면 함께 바뀐다) |

## 2. 사전을 직접 읽는 학습자 코드 (admin 제외 42 파일)

대표 경로: 본문 낱말 풀이 `app/(main)/text/[id]/word-enrichment.ts` · 리더 `lib/library/reader-queries.ts` · 챕터 단어 `lib/library/chapter-words-queries.ts` ·
플래시카드 `lib/flashcard/dict-extras.ts`·`hub-words.ts` · 전역 검색 `lib/search/global.ts` · WordBlitz 단어 풀 `lib/wordblitz/word-pool.ts` ·
도서 보조 단어 `components/library/books/BookSupportVocabPanel.tsx` · 단어장 펼침 `api/vocab/[setId]/spread` · 교사 과제 `lib/teacher/assignment-vocab.ts` · /fit 분석 `lib/textfit/*`(뜻이 아니라 수준·빈도만 사용).

이 경로들은 사전 행을 실시간으로 읽으므로 **사전 행이 자체 작성으로 바뀌면 그대로 따라 바뀐다.** 따라서 노출 개선의 단위는 화면이 아니라 사전 행이다.

## 3. 순서

1. 5,272 — 자체 작성 → 검증 → 승인 SQL(`run-20261113/apply.sql`) → 31 단어장 재공개 SQL(`rights-republish.mts`).
2. 공개 단어장의 나머지 imported 낱말(14,097 − 1차 중복분) — 같은 도구로 다음 회차.
3. 나머지 사전 imported 행 — 학습자 노출이 확인되는 순서로.
