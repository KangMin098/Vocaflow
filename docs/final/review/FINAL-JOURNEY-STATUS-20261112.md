# J01~J09 최종 수용 상태 (2026-11-12 · 기존 증거 재사용 — 재실행 없음)

판정 근거는 아래 문서의 실행 기록이다: [ACCEPTANCE-APPROVAL-BUNDLE-20261110](./ACCEPTANCE-APPROVAL-BUNDLE-20261110.md)(A·D·E·F 절) · [J08-rights-decision-20261112](./J08-rights-decision-20261112.md) · [translation-rights-18-crosscheck-20261112](./translation-rights-18-crosscheck-20261112.md). 원장(FINAL_LEDGER)의 상태 열은 Root 판정 몫이라 고치지 않았다 — 이 문서는 그 판정의 입력이다.

| 여정 | 상태 | 증거(범위) | 남은 것 |
|---|---|---|---|
| J01 CSAT/CST | **LIVE_VERIFIED(2022#20 범위)** | 사용자 권리 결정(비상업 · 지문 미배포) · Gold(정답 채택 · Codex 독립 일치) · 분석 v5 교정 · V0 6/6([J01-minimal-acceptance](./J01-minimal-acceptance-20261112.md)) | 유료화 전 평가원 문의 · 재결정 |
| J02 읽기·완료·재진입 | **LIVE_VERIFIED** | B01-J02(D-3 · 「Twenty Years After」 장 완료·재조회·B 경계) · B02 퀴즈 서버 채점→피드백→다음 문항(쓰기 0) | — |
| J03 어휘·복습 | **LIVE_VERIFIED** | B01-J03(D-4 · 구독·Flashcard 10·WordBlitz·재진입) | — |
| J04 기사 연습 | **LIVE_VERIFIED** | B01-J04(A-4 · 제출·영수증·재진입 10/10) | — |
| J05 목표·학습지도 | **LIVE_VERIFIED** | B04-J05(목표→계획 확정→새로고침 재조회→A/B 경계 6/6) | funnel 상한 초과 1회(사실 기록 · 재발 방지 guardWrites) |
| J06 듣기·말하기·받아쓰기 | **LIVE_VERIFIED(저장·재진입) + AI_VERIFIED(B05)** | B01-J06(D-5 · 받아쓰기·EchoMatch 세션 종료) · B05 가상 장치 + Codex 검수(러너 지름길 3건 수정) | B05 실기기 4단계(사람) — 미확인, LIVE 로 표시하지 않음 |
| J07 교재 학습 | **LIVE_VERIFIED(평가 6문항 범위)** | 사람 Gold·권리 14(사용자 본인) · 자격 · 발행 12 · V0 9/9(F 절) | 교수 2문항은 근거 없어 미발행 — 최소 1팩 요건(평가 문항 있는 1 TASK) 밖, 선택 후속 |
| J08 고전 콘텐츠 | **LIVE_VERIFIED** | 「Pride and Prejudice」 사용자 권리 결정 · 받기→1장 완료→재조회→이어 읽기→B 경계 · PG 문구 0 | 번역서 판단 불가·충돌 13권은 공개 유지(위험 신호 없음), 위험 9권 비공개 완료 |
| J09 교사·보호자 지원 | **LIVE_VERIFIED** | J09-1 RLS 16/16 · J09-2 교사 UI 8/8(D-2) | — |

## 남은 필수
- **외부**: B05 실기기 확인(사람) · J01 유료화 시 평가원 이용 조건 재확인.
- 코드로 해결할 필수 결함: 확인된 것 없음.

## 2026-11-13 갱신

- J08: 「Pride and Prejudice」는 Cycle 8(사용자 승인, 재수집 불일치 61→60장) 으로 비공개 — 학습자 서가에 회수됨 표시. 대체 공개 고전 「Death Comes for the Archbishop」(619f05cb · 9장 · standard_ebooks · copyright_safe_in_kr · source_fetched_at 있음)로 재검증 8/8 PASS(받기→1장 완료→재조회→이어 읽기→서가 1/9→B 경계→PG 문구 0). 러너는 J08_BOOK_ID·J08_CHAPTERS 로 도서 지정.
- J02·J04: 현재 main 에서 재실행 PASS(J02 Le Morte d'Arthur 2장 · J04 제출·영수증·재진입·B 경계). J04 첫 글 목표 단추 하이드레이션 전 무반응 수정.
- J06: EchoMatch 녹음 시작 실패 안내 수정(코드·단위 테스트). B05 실기기 확인은 여전히 사람 몫.
- J05·받아쓰기 복구: 코드 리뷰·단위 650 통과, 브라우저 미확인.
