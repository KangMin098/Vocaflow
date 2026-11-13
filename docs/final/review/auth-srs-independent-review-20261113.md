# 독립 리뷰 — auth·srs 3커밋 (2026-11-13)

- 리뷰어: ai_review:claude (작성 세션 아님) · 대상: `a4de7ea37` · `3b9a594db` · `8a6712522`
- 실행: `vitest run` flush-durability · site-header-banner-track · `src/app/(auth)` 전체(T-0468·T-0513 포함) · `src/hooks/__tests__` — 16 파일 90 통과 / 4 skip / 0 실패
- 결론: **P0·P1 없음.** P2 3건(후속 권고, 차단 아님).

## P0
없음.

## P1
없음.

## P2

1. **로그인 직후 profile 공백 창** — `apps/web/src/hooks/useAuth.ts:76-85`. SIGNED_IN 시 `setUser` 뒤 프로필은 다음 틱에 조회되며, 초기 `getUser` 경로가 이미 `isLoading=false` 로 만든 상태라 그 사이 `role` 은 기본값 `'user'`. 수정 전에도 await 동안 같은 창이 있었으므로 회귀는 아니고, 현재 `useUser().role` 로 화면을 막는 클라이언트 컴포넌트는 찾지 못했다(서버 가드가 권한 판정). 권고: SIGNED_IN 에서 사용자가 바뀌었을 때 `setProfile(null)`+`setLoading(true)` 를 함께 걸어 role 소비자가 확정 전 값을 쓰지 않게 한다. 사용자 일치 확인(`user?.id !== user.id`)으로 늦은 응답의 교차 오염은 막혀 있다.
2. **flushOnLeave 중복 제거는 "같은 본문"만 묶는다** — `apps/web/src/lib/srs/flush-session.ts:157`. 키가 큐 전체 JSON 이라 서로 다른 카드 평가는 본문이 달라져 **둘 다 전송된다(정상 평가 유실 없음 — 확인)**. 다만 [A] 전송 직후 B 를 평가하고 다시 떠나면 [A,B] 가 곧바로 나가 A 가 겹쳐 전송될 수 있고, 근본 원인인 서버 멱등 가드(읽고-쓰기)의 경합은 그대로다. 또 `flushPendingSession`(확인 전송)과 beacon 이 겹치는 경우도 이 창이 막지 않는다. 권고: `learning_records (user_id, vocabulary_id, attempted_at)` 유일 제약 + `on conflict do nothing`(DB 승인 대상, L4) 또는 항목 단위 최근 전송 집합으로 키를 좁힌다.
3. **탭 순서 대 시각 순서** — `apps/web/src/app/(auth)/login/page.tsx` 「비밀번호 찾기」 Link 가 absolute(`top-[-12px]`)로 비밀번호 라벨 줄에 보이지만 DOM 상 제출 단추 뒤. 의도된 변경이며 초점 표시(focus-visible outline)와 44px 대상은 유지됨. 화면 확대·긴 오류 문구로 레이아웃이 바뀌면 라벨/오류와 겹칠 수 있으니 오류 표시 상태에서 한 번 육안 확인 권장. 하이드레이션 전 `disabled` 는 T-0468(누른 단추 초점 유실) 계약과 충돌하지 않는다 — 연결 후에는 `aria-disabled` 만 쓴다.

## 확인했으나 문제 없음
- 랜딩 띠 계측: `pathname === '/'` 일 때만 기록, 별도 요소 클릭이라 `LandingCta` 의 `landing_cta_clicked(target=fit)` 와 중복 집계 없음(같은 이벤트 이름이라 위치 구분은 불가 — 필요하면 닫힌 열거형 `placement` 속성 추가).
- 하이드레이션 직전 입력 보존: `formRef.elements` 에서 읽어 state 로 이관 — 정상. `?next=` 계약(`lib/auth/redirect.ts`)은 세 커밋이 건드리지 않음.
- onAuthStateChange 콜백 동기화: 잠금 교착 해소 방향이 Supabase 권고와 일치, 회귀 테스트 존재.
