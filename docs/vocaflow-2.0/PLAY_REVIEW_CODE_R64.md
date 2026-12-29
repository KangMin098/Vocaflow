# everyEN Play 코드 검수 R64 — 조치와 「확인 못 함」 시험 결과

원 검수: `play-codex-out/review-code/REPORT.md`(HEAD f45942bb). 이 문서는 64차에 고친 것과, 검수의 「확인 못 함」 표 가운데 코드로 확인할 수 있는 부분의 시험 결과다. 실제 계정·운영 DB·배포 번들은 이번에도 보지 않았다.

## 조치

| 건 | 조치 | 주요 파일 |
|---|---|---|
| 01 높음 | 숫자 관문은 첫 단계로만 남김. 보호자 화면 내용(사용 시간·기록 내려받기·학년·들고 갈 것·기기 목소리·칭찬 음성)은 **계정 비밀번호 재확인** 뒤에만 그린다. 서버가 세션을 남기지 않는 별도 Supabase 클라이언트로 `signInWithPassword` 를 다시 해 보고, 지금 로그인한 계정 ID 와 같을 때만 10분짜리 HMAC 서명 권한(보호자 ID 묶음)을 준다. 웹은 httpOnly·SameSite=Strict 쿠키, 패드는 본문 토큰 → `X-Play-Guardian-Grant` 머리글. `setKidsDailyLimit`(패드 `setDailyLimit` 포함) · `saveChildGrade` · `exportPlayCarryOver` · `/everyen/play/records` 가 서버에서 권한을 다시 확인한다. 10분에 5번 틀리면 막음. 보호자 화면을 닫으면 권한을 지운다. | `lib/play-guardian/grant.ts` · `app/kids/_data/guardian-grant.ts` · `app/kids/_data/guardian-grant-http.ts` · `app/everyen/play/guardian-grant/route.ts` · `components/kids/PlayGuardianReauth.tsx` |
| 02 중간 | 로그아웃 때 보호자가 **남기고 잠그기 / 이 기기에서 모두 지우기** 중 하나를 꼭 고른다. 잠긴 동안 녹음·칭찬 저장소는 읽기 빈 값·쓰기 거절(아이 화면 재생·엽서 덮어쓰기 멈춤). 보호자 재확인이 서버에서 확인되면 잠금이 풀리고 열린 보관함이 다시 읽는다. 패드 셸 로그아웃은 잠그기. | `lib/play-guardian/voice-lock.ts` · `PlayLocalRecordings.tsx` · `PlayPraiseVoice.tsx` · `PlayGuardianAccount.tsx` · `app/PlayApp.tsx` |
| 09 낮음 | `app/dev/layout.tsx` 가 운영(NODE_ENV=production)에서 `/dev` 와 그 아래 전부를 `notFound()`. play-* 페이지의 자체 차단은 그대로. | `app/dev/layout.tsx` · `app/dev/dev-surface.ts` |
| 10 낮음 | 운영에서는 `play_art` · `play_gameart` 의 주소·기억 값, `play_motion_tier`, `play_cuts` 주소 값을 무시하고 환경 기본값만 쓴다. | `lib/play-device/experimental-overrides.ts` · `art-mode.ts` · `game-art/switch.ts` · `motion/device-tier.ts` · `motion/cuts.ts` |

서명 키: `PLAY_GUARDIAN_GRANT_SECRET`(32자 이상, 선택)가 있으면 그것, 없으면 기존 서버 비밀 `SUPABASE_SERVICE_ROLE_KEY` 에서 HKDF(용도 이름 `guardian-grant-v1`) 파생. 둘 다 없으면 발급·검증 모두 실패(닫힌 실패). DB 마이그레이션 없음.

## 「확인 못 함」 표 — 코드로 시험한 것

| 항목 | 시험 | 결과 |
|---|---|---|
| 다른 계정으로 진도·설정·기록을 쓰거나 읽기(서버 경로) | `guardian-grant-r64.test.ts`: 계정 A 로그인 + 계정 B 아이 → 시간 설정·학년·들고 갈 것·기록 내려받기 모두 소유 확인에서 거절(권한이 있어도). B 계정의 권한 토큰·B 계정 비밀번호로는 A 가 열리지 않음. 다른 키로 서명·변조·만료 토큰 거절. | 통과(11) |
| 숫자 관문만으로 보호자 서버 동작 | 권한 없는 `setKidsDailyLimit` 은 서비스 쓰기 전에 거절, records 403. | 통과 |
| 공유 기기에서 계정을 바꾼 뒤 기존 녹음 | `guardian-lock-r64.test.tsx`: 바뀐 계정의 아이 ID 로만 저장소를 읽음 · 잠긴 저장소 읽기 빈 값·쓰기/지우기 거절 · 재확인 뒤 다시 읽음 · 지우기 선택은 두 IndexedDB 를 지움. 로그아웃 선택은 `play-guardian-account.test.tsx`. | 통과 |
| /dev 운영 차단 | 운영 조건에서 `/dev` 레이아웃이 `notFound()`. | 통과 |
| 실험 주소 설정 | 운영 조건에서 주소·기억 값 무시, 기억에 쓰지 않음. | 통과 |
| 다시 읽기 별 계산 버전 | 앱 규칙은 기존 `first-read-rewards.test.ts` · `first-read-stars-sql.pglite.test.ts` 가 다룬다(64차 별 작업 담당 쪽). dev DB 에 어느 SQL 판이 적용됐는지는 `PLAY_APPROVAL_QUEUE.md` 4번(R10, 승인 대기)이 기록이며, 이 작업에서는 DB 를 보지 않았다. | 코드로 판정 불가 — 남김 |

## 남은 것

- 소셜 로그인처럼 비밀번호가 없는 보호자 계정은 재확인을 할 수 없어 보호자 화면이 닫힌 채다(409, 화면에 안내). 다른 재확인 수단(메일 OTP 등)은 정하지 않았다.
- 재확인 때 만든 Supabase 세션은 저장하지 않고 버린다(로그아웃 호출은 전체 세션을 끊을 수 있어 부르지 않음). 서버 쪽 세션 기록은 Auth 만료 정책으로 정리된다.
- 기기 잠금은 브라우저 저장소 표시라 개발자 도구로 풀 수 있다. 완전히 막으려면 「지우기」를 골라야 한다.
- 실패 횟수 제한은 서버 프로세스 메모리 기준이다(여러 인스턴스면 인스턴스마다).
- 실제 로그인·패드 기기·운영 배포에서의 확인은 하지 않았다(LIVE_UNVERIFIED).
