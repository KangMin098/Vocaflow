# J08 고전 작품 권리 결정 (2026-11-12)

## 사람 결정 (human)

- 결정자: 사용자 — 2026-11-12 대화 승인 「Pride and Prejudice 승인」
- 작품: Pride and Prejudice · Jane Austen(1817 사망) · `library_books` `ac506006-6147-4d23-8dba-72698eb7e9ae` · Gutenberg #1342 · 61장
- 사용 범위: 본문 저장 · 표시 · 전송 · 퀴즈/어휘 파생
- 조건: 학습자에게 Project Gutenberg 명칭 · 헤더 · 라이선스 문구를 보이지 않는다(B01-J08 러너가 화면에서 검사). 출처는 내부 권리 기록으로 보존
- 실환경 수용 B01-J08 1회 승인(같은 대화)

## AI 조사 (ai_review — 사람 결정 아님)

| 조사자 | 결론 |
|---|---|
| Claude(서브에이전트) | 「Twenty Years After」 #1259 번역자 미상 → 한국 보호기간 미확정(위험 중) · Pride and Prejudice 위험 낮음 · 1순위 권고 |
| Codex(gpt-6.1, 독립) | 같은 결론 · #1259 번역 KR 만료 확정 보류 · PG 상표 제거 조건 상세 → [j08-codex-rights-20261112.json](./j08-codex-rights-20261112.json) |

## 미결 (J08 차단 아님)

- 「Twenty Years After」: 대본 번역자 · 연도 특정 전에는 J08 정본으로 쓰지 않는다(J02 수용 증거는 그대로 보존).
- 구조 결함: `copyright_safe_in_kr` 는 원작자 사망연도만 보는 자동값이라 번역서의 번역자 권리를 판정하지 못한다(`packages/library-pipeline/src/ingest/gutenberg.ts`). 보정은 DB 변경 승인 대상.
