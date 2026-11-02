# T-0145 E1 증거 정리 (GOAL-CONTINUATION-PARALLEL-6-20261102 v1 §E1)

새 기능·부모/제품 코드 변경 없음. 새 worktree 없음. 새 whole-main E2E 실행 주장 없음.

## 1. 고정 기준
- T-0145 브랜치 `feat/csat-s2b-34-interactive` HEAD `f53ae51fbd166ab0dff02b819734375ce3af5290`(미추적 `apps/web/debug.log` 보존).
- 부모 수용 증거: T-0152 커밋 `62cf244857396c3c050df9d94cdf4a9c3088627c`.

## 2. 부모 탐색 증거 (재계산 SHA-256 — 계약 값과 일치)
| 파일 | SHA-256 | 결과 |
|---|---|---|
| AI-Control/runtime/t0152-r3/run13/run13-e2e-34.log | 614be2bec7b6a5b4f61d19d0600986814a88b01a03ef3605f29124e8b66f3360 | 4 passed(D1~D8·R152-02 × 1280/1440) |
| AI-Control/runtime/t0152-r3/run13/run13-e2e-disc.log | 11a94af893928f4f2010c4c6a19b8eae241a993d59cde1e70d0fd5a042a87f58 | 4 passed |

## 3. 소유 도구·여정 스펙 바이트 대조 (git blob)
T-0145가 바꾼 14개 경로(ca4b1467b..f53ae51fb) 전부 f53ae51fb = 62cf2448 = 현재 main blob 동일:
InquiryV3Panels.tsx 935ffc6e · Interactive34.tsx 51f869b6 · interactive-34.ts 0721caee · data.ts 732b6530 · labels.ts 81de6a20 · s2b-browser.fixture.tsx a788c3e8 · s2b-interactive34.test.tsx 3c62c7dc · csat-s2b-interactive34.spec.ts 761681b0 · 스냅샷 6장(4d801a2e·d4d15a2b·2b6aba5c·399bae3b·62bd2285·c50cf821).
부모 여정 스펙 `apps/web/tests/e2e/csat-judgment-tools-34.spec.ts` blob 3693bd0e — 62cf2448 = main 동일.

## 4. 재사용 (정확히 결속된 것만)
- 단위 41: runtime/t0145-s2b/r2-vitest.log SHA af2201e5…d9aa(41 passed, 6 files) — 대상 파일 blob 위 §3과 동일.
- 패널 PC 8: runtime/t0145-s2b/r3c-playwright.log SHA 8d008ef206d7f967d9c2da80d53a207ed01e6bc5b7d125e843ef2b71bce28677 (8 passed, 1280/1440 × 4). 해당 스펙 blob 761681b0 동일. 단, R3_READY 기록상 작성자 자체 검증(독립 판정 아님).

## 5. C7 (판단→설계→판단 선택·포커스 보존)
부모 스펙 D2(줄 126~) 가 근거 판 왕복 + 장면 왕복 뒤 도구 선택 보존을 단정하며 run13-e2e-34.log 에서 1280/1440 통과. 이미 결속돼 있으므로 추가 통제 왕복은 **실행하지 않음(NOT_RUN — 불필요)**.

## 6. 현재 소스 한계
62cf2448 이후 main 의 부모 `AnalysisTheater.tsx`(+144/-24)·theater CSS 등이 바뀌었다. 위 부모 증거는 62cf2448 기준 역사적 증명이며 현재 main 부모에 대한 새 E2E 증명이 아니다. 소유 파일·두 스펙 바이트는 현재 main 과 같다.

## 7. 미실행
VFC evidence·submit·push 안 함. 독립 리뷰 메모 재사용 안 함(r3 독립 판정 없음 상태 그대로).
