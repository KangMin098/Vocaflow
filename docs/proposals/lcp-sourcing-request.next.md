# LCP 소싱 요청 — 2차 지시 (P1 검수 뒤, 2026-12-04)

P1 검수 결과: 커밋 `186224f06` · 예시 3권(A Princess of Mars · The Lost World · Five Children and It) 개발 DB `ready`·사망연도·라이선스 확인 · 런북·슬래시 명령·Codex 스킬·도움말·문서 갱신 확인. 수용 기준 §9 통과로 본다.
남은 것은 「말로 주문하면 **어느 소스에서든** 받아 **발행까지** 간다」에 필요한 아래 다섯 가지다. 순서대로, 되묻지 말고 끝까지 진행한다. 개발 DB 데이터 쓰기는 `/db-checkpoint` 앞뒤 스냅샷을 남기고 진행한다.

## 1. 예시 3권 발행까지
`ready` 3권을 관리자 발행 경로(force-publish 와 같은 RPC·트리거 — 직접 UPDATE 금지)로 `published` 까지 올리고, 챕터 단어장 발행·표지·학습자 화면 노출을 확인한다. RUNBOOK S7 에 「dev 에서 발행까지 가는 명령」을 추가하고 `request.mjs publish --dir` 로 묶는다(재실행 안전).

## 2. 죽었던 소스 재실증
Project Gutenberg(Gutendex)·Lit2Go 가 당일 장애로 빠졌다. 복구됐는지 확인하고 같은 주문을 `--refresh` 로 다시 돌려 ① 다운로드 수 신호가 점수에 들어가는지 ② SE·PG 판본이 작품 키로 묶이는지 ③ PG 머리말/꼬리말(상표·라이선스 문구)이 본문에서 빠지는지(회귀 테스트) 실증한다. 아직 죽어 있으면 녹화한 응답 픽스처로 ①②를 테스트하고 보고에 적는다.
다른 주문 두 개로 일반화도 확인한다: 「초등학생용 짧은 그림책 5권」(StoryWeaver 경로·CC BY 표시 문구) · 「고등학생이 읽을 만한 추리 단편 인기순 3편」.

## 3. 사망연도 백필 (P2-1)
`library_books` 의 `author_death_year` 빈 행(SE 371행 등)을 Wikidata P570(없으면 Open Library 저자 레코드)로 채운다. 3단 드레인으로: export(저자별 묶음) → 조회·대조(동명이인은 작품명으로 확인, 필명·공저·불명은 비워 두고 사유 기록) → import(`--commit`, 근거 URL 을 `curation_metadata` 에 키 하나로 추가 — 통째로 덮지 않는다). 번역서는 번역자와 번역자 사망연도도 같은 방식으로 기록한다(`translation-rights.ts` 재사용, 열이 없으면 jsonb 키).
끝나면 `lcp-sourcing-p2-impact.md` 의 측정을 다시 돌려 표를 갱신한다.

## 4. 권리 게이트 (P2-2) — 적용 직전까지
백필 뒤 수치로 SQL 초안을 고치고, **KR 보호기간 내로 확정된 발행본 목록**(저자·사망연도·근거 URL·만료 연도)을 `docs/proposals/lcp-sourcing-p2-kr-restricted.md` 로 낸다. 마이그레이션 적용과 그 책들의 처리(내림/유지)는 사용자 결정이므로 하지 않는다 — 이 항목만 멈추고 5번으로 간다.
그 사이 소싱 쪽 방어는 이미 `rightsVerdict` 가 하고 있으므로, `commit` 이 넣는 행에는 판정 결과(us/kr/근거)를 `curation_metadata.rights` 에 남긴다.

## 5. 신규 소스 + 관리자 화면 (P2-3 · P3)
- fetcher·ingester 추가: Global Digital Library(공개 API) → Book Dash → Bloom Library(CC BY·CC0 만). source CHECK 제약 변경이 필요하면 마이그레이션 SQL 을 4번 목록과 함께 제시하고, 적용 전까지는 `plan`(후보 탐색)까지만 동작하게 한다.
- Open Library 인기 신호(ratings·want-to-read)와 저자 사망연도 조회를 `plan` 에 붙인다(메타데이터만).
- `/admin/curation` 「소싱 요청」 탭: `scripts/lcp/sourcing/runs/*` 를 읽어 요청·후보·판정 근거·권리 표지·LCP 상태를 보여 준다(테이블 없이 파일 기반으로 먼저. 3B 관리자 스킨·도움말·ADMIN_CONSOLE 갱신).

## 보고
항목별 결과 · 발행된 책 · 재실증한 주문 3개의 선정 결과 · 백필 수치(채움/미확정) · KR 보호기간 내 발행본 수 · 사용자 결정이 필요한 것(마이그레이션 2건, 해당 발행본 처리)만 따로 정리.
