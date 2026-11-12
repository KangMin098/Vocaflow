# 계보 재결속 실행(lineage rebind) — 2026-11-12

R0 Cycle 6 · C1 / C1-01 / R0-CONTENT · 사용자 결정 「계보 기록하며 재발행」. **미적용 — Team Lead 승인 대상.**
SQL: `lineage-rebind-20261112.sql` · SHA-256 `5f5a138d00cf4ab24500bb6a9b751099122d5a6d33588b33b28538d4fbc7c1bf`

## 방법
- 세트 id·단어(shared_words)는 바꾸지 않는다. 생산자 선택 함수(`select_book_chapter_vocab` · `select_article_vocab`, cap 동일 적용)를 지금 다시 돌려 현재 세트 단어 열(sort_order 순)과 **정확히 같은 세트만** 결속한다.
- 결속: `curation_query.lineage` 에 `run_ref='lineage_rebind:<set_id>:tx<txid>:<UTC>'` · producer · recorded_at · `verified_word_match=true` · `rebind='lineage_rebind_20261112'`, underivable 표식 4키 제거(원본은 `rebind_prev` 에 보존 → 롤백).
- 불일치·선택 0행: 결속하지 않고 `rebind_check='mismatch'` 추가, underivable 표식 유지(감사에서 documented_gap 그대로).
- run_ref 는 생성 당시 run 이 아니라 「오늘 재선택·대조한 실행」임을 이름으로 드러낸다. vocab_runs 는 VCB 전용이라 쓰지 않았다.
- c102 비공개 세트(1,050)는 is_published=false 라 제외.

## 기대 건수(read-only 실측 · 2026-11-12)
| 클래스 | 대상 | 일치(결속) | 불일치 | 선택 0행 |
|---|---:|---:|---:|---:|
| 도서 챕터 세트 | 9,522 (290권) | 5,515 | 4,000 | 7 |
| 지문 세트 | 279 | 106 | 119 | 54 |
| themed | 6 | — (생산자 함수 없음, 손대지 않음) | | |
- 도서 실측은 cap 무시 비교. cap 있는 공개 세트 360 은 적용 SQL 이 cap 으로 잘라 비교하므로 결속이 최대 +360 늘 수 있다(적용 후 검증 1 로 확정).
- 불일치 원인(추정 아님, 미조사): 세트 생성 후 어휘·사전·선택 규칙이 바뀐 것. 불일치 세트를 「재발행」으로 맞추면 학습자가 보던 단어가 바뀌므로 이번 범위 밖 — 별도 결정 필요.

## 지문 content_hash
- 규약: `scripts/acp/*` 의 sha256(body, UTF-8) hex(md5 아님). SQL: `encode(extensions.digest(convert_to(content,'UTF8'),'sha256'),'hex')`.
- 대상 공개 3편: 026e7019(usgs·37문항) · 0389e9bd(usgs·37) · 893b8c4d(factbook·10) — 연결 문항 84(지시의 47과 다름, 실측 기준). 세 행 모두 적격 캐시가 본문 지문 결속이라 updated_at 변화 영향 없음.
- 선택: 비공개 archived 2편(4e921343·9문항, 0e401c59·83문항)도 해시 공백 — 기본 미포함.

## 도서 source_fetched_at — 쓰지 않음(선택지)
1. **권장: 유지** — underivable 표식 + `lineage.revision_hash`(장 해시)로 개정 축 충족. 지금 다시 받아 `source_fetched_at=now` 를 쓰면 저장된 장 본문이 그 수집에서 온 것처럼 보이게 된다(사실 아님).
2. 재검사 기록 — 271권 원문 URL 을 HEAD/GET 해 `lineage.source_recheck={checked_at,http_status,etag,last_modified}` 만 기록(source_fetched_at 는 비움). 본문 동일성은 재파싱 없이 증명 못 함. 네트워크 271회.
3. 진짜 재수집 — 재수집·재분석 후 장 해시가 같을 때만 source_fetched_at=재수집 시각. 파이프라인 재실행 비용이 큼.

## 적용 순서
1. 사전 확인: 롤백 주석의 `?|` 확인 쿼리 = 0 (2026-11-12 실측 0).
2. R1 DO 블록을 「남은 도서 수」가 0 이 될 때까지 반복(20권/회, 약 15회, timeout 시 LIMIT 축소).
3. R2 한 번 → A 한 번.
4. 검증 1~4, 이후 R0-CONTENT-AUDIT §6-2 재측정.
5. 롤백: SQL 끝 주석(rebind 표식 행만).
