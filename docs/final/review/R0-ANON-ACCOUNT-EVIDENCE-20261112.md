# R0-ANON-ACCOUNT 증거 매핑 (2026-11-12)

정본(읽기 전용): `D:/workspace/Vocaflow-AI-Control/goals/GOAL_ACCEPTANCE_CRITERIA.json` → `R0-ANON-ACCOUNT`
- condition: 익명 체험과 가입 이후 기록의 보안/동의/연결·중복 방지 검증
- required_evidence: ① anonymous session authorization tests ② data migration integrity and consent test ③ session fixation protection check

이 문서는 증거 위치를 연결할 뿐이다. 정본의 `status`는 바꾸지 않는다(판정은 정본 수용 경로에서 한다).

## 증거 등급

| 표기 | 뜻 |
|---|---|
| **UNIT** | vitest 단위 테스트(저장소·서버 관문을 대역으로 실행) |
| **PGLITE** | vitest + PGlite에 실제 마이그레이션 SQL(표·RLS·RPC)을 올린 계약 테스트. 실제 Supabase dev DB 아님 |
| **COMPONENT** | vitest 브라우저(chromium) 마운트 테스트. fetch는 대역 |
| **LIVE** | 실제 dev 서버·dev Supabase에서 Playwright로 실행한 1회 증거 |

## 이번 실행 결과(2026-11-12, worktree `Vocaflow-claude-a-lcp-20261109`, 기준 main `fdb705a59` 병합 후)

| 파일 | 등급 | 결과 |
|---|---|---|
| `apps/web/src/lib/textfit/__tests__/trial-link.pglite.test.ts` | PGLITE | 29 passed |
| `apps/web/src/lib/textfit/__tests__/trial-link-hostile.pglite.test.ts` | PGLITE | 58 passed |
| `apps/web/src/lib/textfit/__tests__/trial-link-hostile-withdraw.pglite.test.ts` | PGLITE | 9 passed |
| `apps/web/src/lib/textfit/__tests__/trial-link-retry.pglite.test.ts` | PGLITE | 8 passed |
| `apps/web/src/lib/textfit/__tests__/trial-link-server.test.ts` | UNIT | 35 passed |
| `apps/web/src/components/textfit/__tests__/trial-link-consent.test.tsx` | COMPONENT | 39 passed |
| **합계** | | **6 files · 178 passed · 0 failed** |

명령: `pnpm exec vitest run <5개 lib 파일>`(139 passed, EXIT 0) · `pnpm exec vitest run src/components/textfit/__tests__/trial-link-consent.test.tsx`(39 passed).

## ① anonymous session authorization tests

| 조항 | 증거(file: test) | 등급 |
|---|---|---|
| 익명 기록 표 직접 접근 차단, RPC는 service_role만 | `trial-link.pglite.test.ts`: 「표 직접 접근은 anon · authenticated · service_role 모두 불가, RPC 는 service_role 만」 · 「anon 역할로 함수를 직접 부르면 거부된다」 | PGLITE |
| 비로그인 prepare · claim · GET 거부 | `trial-link.pglite.test.ts`: 「비로그인 prepare · claim 은 unauthenticated」 · `trial-link-hostile.pglite.test.ts`: 「비로그인 GET → unauthenticated · 저장소 미생성」 · `trial-link-retry.pglite.test.ts`: 「비로그인 재시도는 unauthenticated」 | PGLITE |
| 다른 계정의 핸들·기록 접근 차단 | `trial-link.pglite.test.ts`: 「(h) 다른 계정이 대기 핸들을 제시 → 거부」 · `trial-link-hostile.pglite.test.ts`: 「B 가 A 의 대기 핸들로 claim · decline → pending_other_account」 · 「A 가 소비한 핸들을 B 가 제시 → already_linked_other」 · 「A 의 연결 기록은 A 의 GET 에만 · B 의 GET 은 비어 있다」 | PGLITE |
| 출처·쿠키·한도·실패 닫힘(저장소 전 거부) | `trial-link-hostile.pglite.test.ts`: 「GET 이라도 cross-site · 다른 출처면 거부」 · `trial-link-server.test.ts`: 「레이트리밋 초과 → 429」 · 「getUser 가 던지면 unauthenticated · 저장소 미생성」 · 「저장소 생성 실패(env 없음 등) → 503 · 성공 쿠키 없음」 | PGLITE · UNIT |
| 계정 맥락 UI(비로그인 → 로그인 next=/fit/link, 다른 계정 대기 → 그만두기) | `trial-link-consent.test.tsx`: 「계정 맥락 — unauthenticated 는 로그인(next=/fit/link), pending_other_account 는 그만두기 · 재시도 없음」 | COMPONENT |

## ② data migration integrity and consent test

| 조항 | 증거(file: test) | 등급 |
|---|---|---|
| 동의 없이 이관 0 | `trial-link.pglite.test.ts`: 「(a) 동의 누락 · 거짓 accept · 버전 불일치 → 이관 0」 · `trial-link-retry.pglite.test.ts`: 「재시도에서도 동의는 다시 검사된다」 | PGLITE |
| 동의 기록이 청구와 같은 원장 행 | `trial-link.pglite.test.ts`: 「동의 기록(버전 · 범위 · user)이 청구와 같은 원장 행에 남는다」 | PGLITE |
| 동의 UI 기본 NO · 수락/거절 | `trial-link-consent.test.tsx`: 「마운트만으로는 호출 0 — 확인 버튼 뒤 정확한 요약, 동의 기본 NO(연결 버튼 잠김)」 · 「수락 — 키보드로 동의 · 연결 …」 · 「거절 — claim 없이 끝나고 가입 · 학습은 계속」 | COMPONENT |
| 중복 이관 방지(재시도·응답 유실) | `trial-link.pglite.test.ts`: 「응답 유실: 같은 계정 재시도는 원래 결과(replayed) · 재이관 없음 …」 · `trial-link-retry.pglite.test.ts`: 「claim 응답 유실 → 같은 계정 재시도 3회 모두 원래 결과(replayed) · 원장 1행 · 소유 1행」 | PGLITE |
| 이미 소유된 행 불변 | `trial-link.pglite.test.ts`: 「이미 소유된 행은 건드리지 않는다(user_id is null 인 행만 갱신)」 · `trial-link-hostile.pglite.test.ts`: 「다른 계정이 소유한 기록은 claim 뒤에도 그대로」 | PGLITE |
| 서버가 정오 계산 · 본문 위조 거부 | `trial-link.pglite.test.ts`: 「서버가 정오를 계산하고 …」 · 「본문의 정오 · userId · 토큰 · 다른 문항 · 다른 원문 해시는 거부(bad_request)」 | PGLITE |
| 철회(삭제 없이 연결 해제) 무결성 | `trial-link-hostile-withdraw.pglite.test.ts` 9건(① 소유자 철회 ~ ⑦ 「전 과정에서 DELETE 0건」 · ⑧ 「다른 학습 표는 손대지 않는다」) | PGLITE |

## ③ session fixation protection check

| 조항 | 증거(file: test) | 등급 |
|---|---|---|
| 공격자가 심은 토큰 → 동결 · 이관 0 | `trial-link.pglite.test.ts`: 「(f) 공격자가 심은 T 로 피해자가 기록 → 공격자가 T 로 로그인·prepare → 동결 · 이관 0」 | PGLITE |
| 매 기록마다 머리 회전 · 회전 전 토큰 재사용 시 동결 | `trial-link.pglite.test.ts`: 「(g) 회전 전 토큰 재사용(분기) → 체인 동결 …」 · `trial-link-hostile.pglite.test.ts`: 「회전 전 머리 재사용(record) → chain_frozen …」 · 「동결 뒤 정상 머리로 record 해도 체인이 살아나지 않는다」 · 「prepare 뒤 지워진 머리를 다른 계정이 재사용 → 동결 …」 | PGLITE |
| 인증 prepare가 머리 무효화 · user 결속 핸들 | `trial-link.pglite.test.ts`: 「(e) 인증 prepare 는 이관하지 않고 머리를 무효화 …」 · 「S01: 무효화된 머리는 같은 계정이라도 prepare 불가 …」 | PGLITE |
| 쿠키 위조·주입 경로 차단 | `trial-link.pglite.test.ts`: 「(b) 같은 이름 쿠키 두 개 → 거부」 · 「(c) __Host- 아닌 동명 쿠키는 무시」 · 「DB 에는 해시만」 · `trial-link-hostile.pglite.test.ts`: 「URL 쿼리의 토큰은 무시된다」 · 「본문으로 실제 대기 핸들 원문을 보내도 연결되지 않는다」 · 「형식 밖 쿠키 값 …」 · `trial-link-server.test.ts`: 「readHostCookie: 중복은 무효 · 형식 밖 값은 없음 처리」 | PGLITE · UNIT |

## LIVE — R0 핵심 여정 2단계

- 실행 폴더: main worktree `D:/workspace/Vocaflow-main-serving/.vfc-runs/r0-core-journey-run-20261112T053054/evidence.json` (시작 2026-11-12T05:30:54Z, 새 dev 계정 1개 가입)
- 단계: `1 anonymous_preview` **PASS** · `2 registration_login_with_safe_state_transfer` **PASS** (익명 체험 기록 저장 → 가입 → `/fit/link` prepare → 동의 전 연결 버튼 잠김 확인 → 동의 → `trial-link-linked`)
- 쓰기 상한(guardWrites 실측): supabase_signup 1 · fit_trial_post 3 · unexpected_write 0 · blocked 0
- 이 실행의 전체 verdict는 **FAIL**(6단계 `dcp-revisit` 미표시)이다. 2단계 PASS는 그 단계 범위의 LIVE 증거일 뿐이며, 세션 고정 · 중복 이관 · 다른 계정 공격은 LIVE로 재현하지 않았다(PGLITE 증거만).
- `cookieNamesAfterLink`가 빈 배열이다 — 연결 뒤 `__Host-` 쿠키가 남지 않았다는 관찰이며, 회전·삭제 정책의 LIVE 증명으로 보지 않는다.

## 남은 것

- 세션 고정·다른 계정 공격의 LIVE 재현은 없다(LIVE_UNVERIFIED). 정본 `status` 판정은 정본 수용 경로의 몫이다.
