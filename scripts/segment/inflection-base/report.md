# 굴절 기본형 우선(20261205295000) 적용 뒤 재계산 — 2026-12-05

- 대상: `library_articles` source='original' 5,356편(교재 원작 + 낱말 교체 73편 포함) · RPC `compute_article_coverage` 한 편씩 · 성공 5,356 / 실패 0
- 백업: `backup.jsonl`(id · readable_from_v · comfortable_from_v · lexical_coverage) · 요약 `result.json` · 스크립트 `recompute.mjs`(재실행 안전 · 백업 덮지 않음)
- lexical_coverage 바뀐 글 680 · 칸 이동 21편(전부 하강): V5→V4 13 · V6→V5 4 · V4→V3 2 · V9→V7 1 · V8→V7 1
- 책 쪽 `compute_book_coverage` 는 `library_book_vocabularies.lemma = shared_dictionary.word` 조인 — 이번 변경과 무관, 재계산 안 함

| 칸 | 전 | 후 |
|---|---|---|
| V1 | 15 | 15 |
| V2 | 22 | 22 |
| V3 | 90 | 92 |
| V4 | 80 | 91 |
| V5 | 157 | 148 |
| V6 | 173 | 169 |
| V7 | 97 | 99 |
| V8 | 27 | 26 |
| V9 | 14 | 13 |
| V10 | 4 | 4 |
| 칸 없음 | 4,677 | 4,677 |
