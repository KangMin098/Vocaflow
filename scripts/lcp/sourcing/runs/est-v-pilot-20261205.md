# est_v_level 표본 추정 파일럿 — 2026-12-05

지시함 ③-3. 원자료 `est-v-pilot-20261205.json`(100행, dry-run, DB 쓰기 0). 스크립트 `scripts/lcp/sourcing/est-v-level.mjs --pilot`.

## 방법

표본 본문(앞뒤 5% 제외, 750낱말 창 4개 ≈ 3,000낱말, 짧은 글은 전부) → 소문자로 한 번도 안 나온 낱말(고유명사 후보) 제외 → DB `article_coverage_from_words` → 95%에 처음 닿는 칸(못 닿으면 11).

## 대상 100행

- 정답 비교 50: standard_ebooks 연결 도서(`library_books.readable_from_v` 있음). 이 50행은 기존 `est_v_level` 도 49행에 있다.
- 빈 행 50: gutenberg 13 · standard_ebooks 13 · simple_wikipedia 12 · wikinews 12.

## 결과

- 성공 100/100, 오류 0.
- 비용: 평균 **2.28초/행**(중앙값 1.09초, 최대 45.8초 — 큰 SE 단일 페이지), 평균 **2.02 요청/행**(본문 1 + 커버리지 RPC 1). 소스 간 대기(--delay 1500ms)는 별도.
- 전권 `readable_from_v` 대비(50행): 일치 **0** · ±1 **10** · MAE **2.0** · 편향 **−2.0**(차이 분포 −1:10 · −2:31 · −3:8 · −4:1). 표본 추정은 늘 낮게 나온다 — 전권은 드문 낱말 꼬리가 길어 95% 도달이 늦다. 정답 분포가 V8 4 · V9 40 · V10 6 으로 좁아 순위 상관은 따로 말할 수 없다.
- 보정 +2 를 같은 50행에 대면 일치 31 · ±1 49 가 된다. **같은 표본으로 정한 보정이라 표본 밖 정확도가 아니다** — 스크립트는 `--offset` 기본 0, 쓰기 전에 사람이 정한다.
- 기존 `est_v_level`(카탈로그 추정) 대비(49행): 일치 20 · ±1 37 · MAE 1.0 · 편향 −0.76.
- 빈 행 50의 추정 분포: gutenberg V6–8 · standard_ebooks V6–9 · simple_wikipedia V4–10 · wikinews V5–9.

## 7,166행 전량에 대한 함의

- 이 방법으로 본문을 가져올 수 있는 빈 행: gutenberg 210 · standard_ebooks 110 · simple_wikipedia 414 · wikinews 450 · gdl 1,313 중 epub 링크가 있는 일부(200행 시험에서 52행 = 26%, 약 340행 추정) = **약 1,500행**.
- 못 가져오는 소스: faded_page 1,500 · librivox 753 · openstax 518 · scp_wiki 480 · owid 450 · global_voices 400 · book_dash 214(본문이 그림, 텍스트·epub 없음) · voa_learning 200 · room_to_read 192 · storyweaver 19(`/read` 401) · nasa 157 · open_textbook_library 30 — 어댑터 미구현이거나 공개 본문 경로가 없다.
- 예상 비용(가능 약 1,500행 + gdl 링크 없는 행 시도 ~970회): 처리 ~2.3초 + 소스별 1.5초 간격 → 단일 프로세스 약 2시간, 요청 약 4,000회(gdl 은 페이지+epub+RPC 로 행당 3).
- 실행(Codex): `node scripts/lcp/sourcing/est-v-level.mjs --source gutenberg --limit 300 --out runs/est-v-…json` 으로 dry-run 확인 → 보정치를 정한 뒤 `--offset N --commit`. `--commit` 은 `est_v_level IS NULL` 행만 쓰고 `curation_meta.est_v` 에 근거(raw·offset·coverage)를 병합한다. 실데이터 쓰기라 사용자 승인 대상이다. 이번에 실행하지 않았다.
