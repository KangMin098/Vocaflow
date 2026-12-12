# everyEn Play — 패드 앱 전환 아키텍처 (2026-12-10)

> 사용자 결정(2026-12-10): Play 를 **패드용 앱**(iPad · Android 태블릿)으로 전환한다. 앱스토어·구글플레이 배포와 이후 상업 운영을 전제로, 안정적이고 유연하며 유지보수가 쉬운 구조로 설계한다.
> 이 문서는 `KIDS_PAD_APP_DESIGN.md` 「웹과 홈 화면 설치(PWA)로 먼저」 · `PLATFORM_2_0_DESIGN.md` 「네이티브 앱은 필요해지면」 결정을 **대체**한다. 웹 Play(`/kids`, `/everyen/play`)는 같은 코드로 계속 동작한다(보호자·교실·체험용).

## 핵심 가치 (최상단)

**아이의 영어가 실제로 자라는 것** — 듣기·말하기·읽기·쓰기가 나날이 늘고 그 성장이 보이며, 중간에 그만두지 않게 한다. 재미는 그 수단이다. 설계: [PLAY_GROWTH_DESIGN.md](./PLAY_GROWTH_DESIGN.md).

## 0. 결론 한 줄

**화면은 하나, 데이터 입구는 둘.** 지금의 Play 화면(`components/kids`)을 그대로 쓰는 정적 앱 셸(`apps/play`, Next 정적 내보내기)을 Capacitor 로 감싸 iPad·Android 태블릿 앱으로 내고, 서버 기능은 버전이 붙은 HTTP API(`/api/play/v1`)로 연다. 웹은 기존 서버 액션을, 앱은 API 클라이언트를 같은 `PlayPort` 인터페이스로 꽂는다.

## 1. 왜 이 방식인가 (검토한 대안)

| 대안 | 판단 | 이유 |
|---|---|---|
| A. 웹 주소를 띄우는 껍데기 앱 | 기각 | Apple 심사 4.2(최소 기능) 거절 위험, 오프라인·소리 지연 문제 그대로 |
| B. Android TWA 만 | 기각 | iPad 를 못 낸다 |
| C. Expo(React Native)로 새로 | 보류 | 화면 30여 개·테스트 588개를 다시 만들어야 한다. 품질 상한은 높지만 지금 얻는 것보다 잃는 시간이 크다 |
| **D. 정적 셸 + Capacitor + 버전 API** | **채택** | 화면·테스트를 그대로 재사용, 앱 안에 화면·소리·그림을 담아 오프라인·심사 대응, 네이티브 소리·진동·구매는 플러그인으로 |

C 로 옮길 필요가 생겨도 `PlayPort` 경계와 `/api/play/v1` 은 그대로 쓴다(서버·데이터 재작업 없음).

## 2. 지금 구조에서 확인한 사실 (2026-12-10 코드 기준)

- 진입: `app/kids/page.tsx`(서버 컴포넌트)가 데이터를 모아 클라이언트 `KidsHome` 에 **데이터 + 콜백 props** 로 넘긴다. → 화면은 이미 데이터 출처와 분리되어 있다(전환의 핵심 이음매).
- 서버 액션 25개: `app/kids/actions.ts`(6) · `_data/expansion-actions.ts`(7) · `rewards-actions.ts`(9) · `learning-schedule` · `review` · `worksheets`(각 1). 쿠키 세션으로 인증.
- 라우트 핸들러 6개: `/api/kids/story-media` · `/api/kids/usage` · `/everyen/play/{offline-data, offline-sync, records, worksheets/[id]}`.
- 화면의 Next 의존: `next/navigation` 5파일, `next/image` 3, `next/link` 2, 같은 출처 `fetch('/…')` 3곳(`KidsUsage` · `PlayGuardianExport` · `PlayOffline`).
- 오프라인: `components/kids/offline/cache.ts` + `offline-sync` 라우트가 이미 있다.

## 3. 목표 구조

```
┌──────────── 패드 앱 (iPadOS · Android 태블릿, 가로 우선) ────────────┐
│ Capacitor 네이티브 셸                                                │
│  ├ 웹뷰: apps/play (Next 정적 내보내기, 화면 = components/kids 그대로)  │
│  ├ 플러그인: 네이티브 소리(저지연 효과음) · 진동 · 보안 저장소(토큰)     │
│  │          · 스토어 결제 · 앱 업데이트 확인 · 화면 꺼짐 방지           │
│  └ 앱 안 묶음: 화면 코드 + 핵심 소리·그림(첫 실행 오프라인)             │
└──────────────┬───────────────────────────────────────────────────────┘
               │ HTTPS · Authorization: Bearer <Supabase 세션>
┌──────────────▼──────────── 서버 (apps/web, Vercel) ───────────────────┐
│ /api/play/v1/*  ← 버전 API. 입력·출력 zod 검증, 같은 _data/* 함수 호출  │
│ 서버 액션       ← 웹 Play 전용(기존 그대로)                              │
│ /api/play/v1/config ← 최소 앱 버전·기능 플래그·콘텐츠 꾸러미 목록        │
└──────────────┬───────────────────────────────────────────────────────┘
               │
┌──────────────▼─────────── Supabase (DB · Auth · Storage) ─────────────┐
│ dev(jajenrevcbmrpaliomxv) · staging · prod 프로젝트 분리(상업 운영 전) │
│ 콘텐츠 꾸러미(소리·그림)는 Storage/CDN, 내용 해시 주소                  │
└───────────────────────────────────────────────────────────────────────┘
```

### 3-1. PlayPort — 화면과 데이터의 단일 경계

`lib/play-port/contract.ts` 에 **한 곳**으로 모은다.

- `PlayHomeSnapshot`: `KidsHome` 이 받는 데이터 전체(계정·코스·서재·확장·보상…). 지금 `page.tsx` 가 조립하는 것을 함수 `loadPlayHome(childId, now)` 로 옮겨 웹 페이지와 API 가 같이 쓴다.
- `PlayCommands`: 25개 동작(프로필 만들기·고르기, 진도 저장, 퀴즈·평가 제출, 복습, 칭찬 편지, 방 꾸미기, 책 읽기 기록, 사용 시간, 워크시트…)의 입력·출력 타입.
- 두 구현:
  - `serverActionPort` — 웹: 기존 서버 액션을 그대로 묶는다(변경 없음).
  - `httpPort(baseUrl, token)` — 앱: `/api/play/v1/<command>` 로 POST.
- 화면은 `usePlayPort()` 만 안다. `fetch('/…')` 3곳·`next/navigation` 5곳도 포트·`PlayNavigator` 로 바꾼다(앱에서는 화면 전환을 셸 안 상태로).

### 3-2. 버전 API 규칙 (상업 운영 대비)

- 경로 `/api/play/v1/<command>`, 출시된 앱이 쓰는 v1 은 **깨지 않는다**. 바꿔야 하면 v2 를 나란히 두고 v1 은 최소 지원 버전이 올라간 뒤 내린다.
- 모든 입력은 zod 로 검증, 출력은 계약 타입. 오류는 `{ code, retryable }` 닫힌 열거형(아이 화면에 문구를 서버가 보내지 않는다).
- 쓰기는 **멱등 키**(`Idempotency-Key`)를 받는다 — 패드가 흔들리는 와이파이에서 재시도해도 별·기록이 두 번 들어가지 않는다. 기존 오프라인 동기화 큐가 이 키를 쓴다.
- `/api/play/v1/config`: `minAppVersion`(낮으면 업데이트 안내), 기능 플래그, 콘텐츠 꾸러미 목록(해시). 지금 환경변수 플래그(`playBundlesEnabled` 등)를 서버 응답으로 옮겨 **앱 재배포 없이** 켜고 끈다.
- 계약 테스트: 같은 픽스처로 `serverActionPort` 와 `httpPort` 결과가 같은지 검사(두 입구가 갈라지는 것을 막는다).

### 3-3. 인증·보안 (L3 — 독립 검토 대상)

- 보호자가 로그인(Supabase Auth: 이메일 링크·Apple·Google). 앱은 딥링크로 세션을 받아 **보안 저장소**(iOS Keychain / Android Keystore)에 둔다. 아이 프로필은 보호자 계정 아래(지금 구조 유지).
- API 는 `Authorization: Bearer` 를 검증하고 기존 RLS·서버 검사를 그대로 탄다. 서비스 키는 서버에만.
- 보호자 확인(숫자 게이트)은 구매·외부 링크·설정 앞에 유지 — 스토어 어린이 카테고리 요구.

### 3-4. 오프라인·콘텐츠 꾸러미

- 화면 코드와 **첫 섬의 핵심 소리·그림**은 앱 안에 담는다(첫 실행 오프라인, 심사 통과).
- 나머지 소리·그림·원어 음성(voice-g1)·효과음은 **콘텐츠 꾸러미**: `manifest.json`(경로 → SHA-256·크기) + 파일. 내용 해시 주소라 CDN 캐시가 영구이고, 바뀐 파일만 내려받는다. 앱 업데이트 없이 콘텐츠를 늘린다.
- 학습 기록은 기기 큐(IndexedDB) → 연결되면 `offline-sync` 로 보낸다(멱등 키). 지금 구현을 그대로 확장.

### 3-5. 소리 (토도 수준 효과음의 기반)

- 웹뷰 오디오는 iPad 에서 지연이 있다. 효과음은 네이티브 저지연 플러그인(미리 메모리에 올린 짧은 클립)으로, 웹에서는 Web Audio 로 — `sfx.ts` 뒤에 같은 인터페이스(`SfxEngine`)를 두고 기기에 맞는 엔진을 꽂는다.
- 음성(낱말·안내)은 기존 `useKidsAudio` 경로 유지, 효과음과 겹치면 효과음 자동 낮춤.

### 3-6. 패드 전용 화면 기준

- 기준 해상도: iPad 10세대 1180×820 가로, iPad mini 1133×744, Android 10~11인치 1280×800. 세로는 지원하되 가로 우선.
- 터치 목표 ≥ 64px(아이 손가락, 기존 44px 규칙보다 크게), 손바닥 오터치 방지(가장자리 12px 안 무반응), 마우스 hover 에만 기대는 효과 금지(hover 효과는 보조).
- 안전 영역(노치·홈 막대) 여백, 화면 꺼짐 방지는 낭독·녹음 중에만.

### 3-7. 상업 운영 준비

| 항목 | 설계 |
|---|---|
| 환경 | Supabase dev / staging / prod 분리. 지금은 dev 하나 — **prod 프로젝트 생성은 비용·데이터 결정이라 사용자 승인 필요** |
| 결제 | iPad·Android 디지털 구독은 스토어 결제가 필수. 서버 `play_entitlements`(보호자 단위, 만료일·출처)로 권한을 한 곳에서 판정하고 영수증은 서버에서 검증. 웹 결제는 같은 표에 출처만 다르게 |
| 어린이 카테고리 | 제3자 분석·광고 금지 → 자체 이벤트(`lib/analytics/events.ts`)만, 외부 전송 점검. 개인정보 처리방침·보호자 동의 |
| 관측 | 서버 로그 + 자체 오류 수집 엔드포인트(아이 기기에서 개인정보 없는 오류 코드만). 제3자 SDK 는 어린이 카테고리 허용 범위 확인 후 |
| 배포 | 앱: GitHub Actions → Fastlane(TestFlight · Play 내부 테스트) → 단계 출시. 서버: 기존 main → Vercel. 콘텐츠: 꾸러미 업로드 + manifest 교체 |
| 버전 호환 | 앱 버전 · API v1 · 콘텐츠 꾸러미 버전을 독립으로 올린다. config 가 최소 앱 버전을 알려 강제 업데이트 |

### 3-8. 저장소 배치 (유지보수성)

```
apps/web            서버(API·웹 Play·관리자) — 기존
apps/play           패드 앱 셸: Next 정적 내보내기 + capacitor.config + ios/ android/
packages/play-port  계약 타입·zod 스키마·httpPort (웹·앱 공용)
apps/web/src/components/kids   화면(공용) — 장기적으로 packages/play-ui 로 이동
```
화면을 패키지로 옮기는 것은 앱 셸이 돌아간 뒤 한 번에 한다(지금 옮기면 다른 작업과 충돌).
`apps/mobile`(Expo 기획)은 학습자 일반 앱용으로 남기고 Play 와 섞지 않는다.

### 3-9. 앱에서 핵심 가치(재미) 살리기 — 발굴 목록 (2026-12-10)

| 항목 | 왜 앱에서 더 재미있나 | 상태 |
|---|---|---|
| 손끝 진동 | 맞히면 톡톡, 축하는 두근두근 — 소리 없이도 손으로 느낀다 | 완료 `lib/play-device/haptics.ts`(효과음과 같은 순간 · 보호자 끄기 · 앱은 `configureHaptics`로 Capacitor Haptics) |
| 화면 꺼짐 방지 | 이야기 듣기·따라 읽기 중 손을 떼도 화면이 꺼지지 않는다 | 완료 `lib/play-device/stay-awake.ts` |
| 앱 손맛 | 길게 눌러 복사 메뉴·회색 터치 상자·당겨서 새로고침이 놀이를 끊지 않는다 | 완료 `play-accessibility.css` |
| 뒤로 가면 소리 재우기 | 앱 전환 때 효과음 장치를 재워 배터리·다른 앱 소리를 지킨다 | 완료 `suspendSfx` |
| 네이티브 저지연 효과음 | 누름과 소리의 틈을 줄여 손맛을 살린다 | P4 |
| 홈 화면 위젯·알림 「오늘 모루가 기다려요」 | 앱 밖에서 다시 부르기 | P4~P5(보호자 동의) |
| 애플 펜슬 따라 쓰기 | 손가락보다 정확한 글자 쓰기 | P4 후보 |

다음 20건(학습 6·부가 5·앱 5·패드 4)의 국내외 조사 근거와 설계: [PLAY_APP_FEATURE_DESIGN](./PLAY_APP_FEATURE_DESIGN.md). 펜 따라 쓰기는 거기 L3·T1 로 옮겼다.

### 3-10. P2 구현 현황 (2026-12-10)

- 경로: `POST /api/play/v1/<PlayCommands 이름>` `{ args }` · `GET /api/play/v1/home` · `GET /api/play/v1/course` · `GET /api/play/v1/config`(로그인 불필요). 앱 쪽은 `lib/play-port/http.ts`의 `createHttpClient`.
- Bearer 전용(쿠키 미수용). 요청 맥락(`lib/play-api/context.ts`) 안에서만 `createClient()`가 사용자 JWT + anon 키로 붙는다 → RLS·`ownedChild` 그대로. 고른 아이는 `X-Play-Child`(이 보호자 프로필일 때만).
- 오류 코드: unauthorized(토큰 거절) · unavailable(인증 장애, 재시도) · bad_request · unknown_command · too_large(64KB) · idempotency_conflict · failed.
- 멱등 키: 보호자별 칸(500건 · 24시간, 인스턴스 메모리). 여러 인스턴스 운영 전 같은 범위로 DB 표 이전 필요.
- CORS 기본 `capacitor://localhost`만 — Android 셸·개발 출처는 `PLAY_APP_ORIGINS`에 명시. 최소 앱 버전 `PLAY_MIN_APP_VERSION`.
- L3 독립 AI 검토(AI_INDEPENDENT_REVIEWED): PASS_WITH_FIXES → 지적 5건 반영(앱 학습 일정 저장 출처 검사, 보호자별 멱등 칸, API 응답 쿠키 제거, 기본 출처 축소, 인증 장애≠로그아웃). 남은 정보성: 느린 요청 상한은 플랫폼 시간 제한·속도 제한에 맡김.

### 3-11. P3 셸 현황 (2026-12-10)

- `apps/play`: Next 정적 내보내기(`out/`) + Capacitor 설정(`com.everyen.play`). 화면 코드는 `apps/web/src`를 그대로 쓴다(`externalDir` · `@` 별칭). 경로는 웹과 같은 `/everyen/play`·`/course`·`/assessment`·`/complete` — 화면 안 링크가 그대로 동작한다.
- 빌드: `PLAY_API_BASE=<서버> PLAY_SUPABASE_URL=<공개 URL> PLAY_SUPABASE_ANON_KEY=<공개 anon 키> pnpm --filter play build`. 웹 `.env` 파일은 읽지 않는다(비밀 값이 묶음에 섞일 길을 두지 않음). 빌드 뒤 `apps/web/public/kids`(그림·소리 약 88MB)를 앱 안에 담는다 — 첫 실행부터 오프라인 소리·그림.
- 셸 흐름(`components/kids/app/PlayApp.tsx`): 원격 설정 → (낮은 버전이면 「새 섬 지도가 도착했어요」) → 보호자 로그인 → 홈. 연결이 끊기면 모루와 「다시 연결」 하나. 로그인 만료는 로그인 화면으로. 화면의 새로고침은 `usePlayNav`(웹: 라우터 · 앱: 스냅샷 다시 받기).
- 네이티브 진동: 셸이 `configureHaptics`에 Capacitor Haptics 를 꽂는다(iPad 웹뷰는 navigator.vibrate 없음).
- 아직: Android/iOS 네이티브 프로젝트 생성(`npx cap add android|ios`)과 에뮬레이터 완주 — 이 PC에 JDK·Android SDK 가 없고 iOS 는 Mac 필요. 세션 보관은 P3 웹뷰 저장소 → P4 Keychain/Keystore 어댑터. `PLAY_API_BASE` 기본값 `http://10.0.2.2:3000`은 개발용 — 출시 빌드는 `PLAY_RELEASE=1`로 만들며 https 주소가 없으면 빌드가 멈춘다. 셸에 CSP(연결은 Play 서버·Supabase 만).
- L3 독립 AI 검토(AI_INDEPENDENT_REVIEWED): PASS_WITH_FIXES → 출시 빌드 https 강제·CSP·Bearer 응답 `Vary: Authorization` 반영. 남은 것: 세션을 웹뷰 저장소에 두는 동안(P3)은 내부 테스트용으로만 배포, P4 Keychain/Keystore 로 교체. Android 출처(`https://localhost`)는 배포 시 `PLAY_APP_ORIGINS`에 명시.

### 3-12. P4 네이티브 연결 현황 (2026-12-10)

- 이야기 그림·소리: `story-media` 가 Bearer 를 받는다(GET·HEAD·OPTIONS). 앱은 `lib/play-port/media.ts` 의 `appMedia` 로 받아 blob 주소로 바꿔 끼운다(동시 4개 · 실패는 원래 주소 유지 · 로그아웃/아이 바꾸기에 지우고 revoke).
- 보호자 세션: 네이티브는 `@aparajita/capacitor-secure-storage`(iOS Keychain · Android Keystore, 접두어 `everyen-play.`). 이전 localStorage 세션은 처음 읽을 때 한 번 옮기고 지운다. 브라우저로 연 셸은 localStorage 그대로.
- 보호자 관문 `components/kids/app/ParentalGate.tsx`: 같은 앱 경로가 아닌 모든 링크(다른 사이트·mailto·intent·market 등)를 문서 캡처 단계에서 가로채 두 자리×한 자리 곱셈 뒤에만 연다. 네이티브는 `@capacitor/browser` 시트로 연다.
- 안드로이드 뒤로 가기: 기록이 있으면 뒤로, 놀이 첫 화면이면 종료 대신 최소화. 상태 표시줄 숨김(몰입). 화면 방향은 잠그지 않는다(가로 우선 · 세로 지원).
- 남은 일: 네이티브 프로젝트(`cap add`)·에뮬레이터 실행(JDK/Android SDK·Mac 필요), `allowNavigation` 으로 웹뷰 이동 차단 보강, `window.open`·`location` 직접 이동은 관문 밖이라 화면 코드에서 쓰지 않는다.

### 3-13. P5 안드로이드 앱 현황 (2026-12-10)

- 네이티브 프로젝트 `apps/play/android`(com.everyen.play). 개발: `pnpm --filter play android:dev`(빌드→sync→APK→설치·실행, JAVA_HOME·ANDROID_HOME·PLAY_SUPABASE_* 필요). 개발 서버는 `PLAY_APP_ORIGINS=capacitor://localhost,https://localhost`.
- 버전은 `apps/play/package.json` 하나(versionName·versionCode=major*10000+minor*100+patch · X-Play-App-Version 과 같다). 출시 서명은 `PLAY_ANDROID_KEYSTORE`·`_KEYSTORE_PASSWORD`·`_KEY_ALIAS`·`_KEY_PASSWORD` 환경변수로만.
- 아이·보호자 보호: 백업·기기 이전 제외(allowBackup=false · data_extraction_rules), 광고 ID 권한 제거, 웹뷰 디버깅은 개발 빌드만, 개발 빌드만 cleartext.
- 보호자 메뉴: 화면 구석 톱니 → 보호자 확인 → 다른 아이로 바꾸기 · 로그아웃 · 앱/API 버전. `useParentalGate()` 로 다른 화면도 보호자 전용 동작을 관문 뒤에 둘 수 있다. `window.open` 외부 주소도 관문을 지난다.
- 손맛: 안드로이드 뒤로 가기가 열린 창(관문·메뉴)을 먼저 닫음, 앱을 내리면 소리·말하기 멈춤, 길게 눌러 선택·복사·그림 저장 없음, 글자 크기는 기기 설정을 100~130% 범위로 따름, 낭독은 첫 터치 없이 재생, 키보드가 로그인 칸을 가리지 않음.
- 아이콘·시작 화면: `pnpm --filter play icons` 가 모루 원화(pip-happy-v2)와 섬 바다색으로 만든다.
- 에뮬레이터(Pixel Tablet · API 34) 확인: 설치·실행·로그인 화면·버전 0.1.0/100·뒤로 가기 최소화·런처 아이콘. 로그인 뒤 화면은 보호자 계정 로그인 후 확인.

## 4. 단계 계획

| 단계 | 내용 | 완료 기준 | 승인 필요 |
|---|---|---|---|
| P1 포트 | `PlayPort` 계약 + `loadPlayHome` 추출 + 웹을 `serverActionPort` 로(동작 변경 없음) | 기존 테스트 전부 통과, 화면 동일 | 없음 |
| P2 API | `/api/play/v1/*` + Bearer 인증 + 멱등 키 + config + 계약 테스트 | 두 포트 결과 동일 | **인증 변경 = L3 독립 검토** |
| P3 셸 | `apps/play` 정적 내보내기 + Capacitor iOS/Android, 시뮬레이터 실행 | iPad·Android 태블릿 에뮬레이터에서 코스 1개 완주 | 개발 도구 설치(Xcode 는 Mac 필요) |
| P4 네이티브 | 소리 엔진·보안 저장소·딥링크 로그인·꾸러미 내려받기 | 오프라인 첫 실행, 효과음 지연 측정 | — |
| P5 상업 | prod 환경·스토어 결제·권한 표·개인정보·심사 자료 | TestFlight·Play 내부 테스트 배포 | **prod 프로젝트·개발자 계정·결제 = 사용자** |

## 5. 사용자만 할 수 있는 것

- Apple Developer Program(연 $99) · Google Play Console($25 1회) 가입.
- **iOS 빌드에는 Mac(Xcode)이 필요하다.** 지금 개발 PC 는 Windows 다 → Mac 1대 또는 클라우드 Mac 빌드(GitHub Actions macOS 러너·Codemagic) 중 선택. Android 는 Windows 에서 된다.
- prod Supabase 프로젝트 생성(요금제) · 결제 상품·가격 · 개인정보 처리방침 문안.

## 6. 하지 않는 것

웹 주소만 띄우는 앱, 화면 복제(웹용·앱용 따로), 출시된 API 의 호환 깨기, 어린이 앱 안 제3자 광고·분석, 인증 없이 열리는 쓰기 API.
