# everyEn Play · 소리 섬 생산

`apps/web/src/lib/play-content/island-one.ts`의 주제·대조·5일 활동 명세를 `/admin/play`와 같은 `assemblePlayUnit` / `appendFactoryUnit`으로 조립한다. 기존 네 유닛·20코스의 본문과 순서는 보존한다. 다섯 묶음은 V0 안의 콘텐츠 위치이며 별도 숙달 등급이 아니다.

## 재생성

저장소 루트에서 실행한다. 모두 로컬 파일 작업이며 DB를 적용하지 않는다.

```powershell
node scripts/kids/expansion/build.cjs
python scripts/kids/expansion/encode-images.py
powershell -NoProfile -File scripts/kids/expansion/generate-audio.ps1
node scripts/kids/expansion/build-seed.cjs
```

- `build.cjs`: 실제 30유닛·150코스 JSON, 유닛 명세와 음성 대본을 다시 만든다. 같은 명세면 같은 결과이며 누락 자산 수를 출력한다.
- `encode-images.py`: 기록한 image_gen 원본을 무손실 WebP로 변환한다. 같은 바이트는 재사용하고 기존 경로의 다른 바이트는 쓰기 전에 거절한다. 새 그림은 새 개정 경로를 사용한다. 원본 경로가 없으면 생성 도구 원본을 다시 연결한다. 프롬프트는 `*-image-prompts.json`과 `image-prompts.json`에 있다.
- `generate-audio.ps1`: 설치된 Heami/Zira로 미리 녹음한다. 등록한 해시와 기존 바이트가 같으면 재사용하며, 변조·등록 파일의 `-ForceClip` 덮어쓰기는 거절한다. 새 음성은 새 개정 경로를 사용한다. `-ForceClip`은 해시 등록 전 개발 파일에만 쓴다. 생성은 임시 파일에서 검증한 뒤 옮기므로 실패해도 원본을 덮지 않는다. 학습·평가 화자는 다르며 공개 평가 파일명은 문항 주소다. 정답 낱말을 파일명에 넣지 않는다.
- `build-seed.cjs`: 실제 조립 결과와 내용 해시에 결속한 검토 가능한 SQL만 만든다. DB 연결·적용 기능이 없다. 이미 같은 개정이 발행돼 있으면 동일 본문만 허용하며 다른 현재 발행을 덮지 않는다.

## 발행 관문

1. 실제 `dictionary_kid_core` V0와 `shared_dictionary.kid_safe=true`를 확인한다. 로컬 낱말 정의는 DB 승인으로 간주하지 않는다.
2. 원화·다른 평가 그림·녹음 대본·실제 파일 해시·정답의 유일성과 위치 분산을 검토한다. 결과는 AI 검토로 표시한다.
3. `/admin/play`에서 명세 → 조립 → AI 검토 → iPad WebKit 두 방향 미리보기 → 발행을 진행한다. 바뀐 미디어·개정·검토 해시는 다시 확인한다. 미리보기는 학습 영수증을 만들지 않는다.
4. 진행 중 코스는 시작한 개정으로 마친다. 새 개정은 다음 코스부터 쓰며 과거 발행은 수정하지 않는다.

신규 개발 DB SQL은 중앙 정책에 따라 전문·SHA 승인 후 적용한다. 전후 체크포인트는 `checkpoints.sql`을 사용한다. `PLAY_BUNDLES_ENABLED`는 DB 적용과 수용을 마친 환경에서만 켠다.

게임·챈트·그림 이야기·책 재생은 노출이다. 말하기 점수와 녹음 서버 보관은 없다. 보호자가 켠 기기 보관만 자녀별 IndexedDB에 최대 10개 남긴다. 실제 어린이·물리 iPad·교육 효과 검증은 자동 테스트와 구분한다.

## 개발 DB·실제 로그인 수용

승인된 마이그레이션 적용 뒤 격리된 로컬 Next 서버에 `PLAY_BUNDLES_ENABLED=1`, `KIDS_CURRICULUM_ENABLED=1`, `KIDS_REWARDS_ENABLED=1`, `DEV_ADMIN_BYPASS=0`을 설정한다. 기본 드라이버 주소는 `http://localhost:3230`이다.

- `node scripts/kids/expansion/live-acceptance.cjs --run-dev-write`: 실제 개발 계정·소유권·저장·채점·배치→승급을 검증한다. 합성 자녀의 완료 시각만 서로 다른 과거 날짜로 옮겨 날짜 경계를 확인한다. 실제 하루 경과 검증은 아니다.
- `node scripts/kids/expansion/live-admin-acceptance.cjs`: 실제 제작·검수 계정을 분리해 같은 초안의 공용 어드민 관문과 WebKit 두 방향 미리보기를 확인한다. 기본 발행을 바꾸지 않고 초안을 남긴다.
- `node scripts/kids/expansion/live-learner-ui.cjs --run-dev-write`: 정상 로그인·보호자 입력·배치·실제 활동·새 탭 이어하기를 Chrome과 WebKit 두 방향에서 확인한다.

계정 값은 중앙 비공개 개발 설정에서만 읽으며 출력·추적 파일·브라우저 인증 파일에 남기지 않는다. 합성 프로필·영수증·초안은 삭제하지 않는다. 드라이버 재실행은 합성 기록을 추가하므로 읽기 전용이 아니다. 인증 정리는 현재 세션에 한정한다.

## 4단계 패드 수용 준비

Playwright의 `galaxy-tab-chromium-landscape`·`galaxy-tab-chromium-portrait`는 설치된 Playwright의 Galaxy Tab S9 장치 정의를 쓴다. Android 실기기 결과로 표시하지 않는다. 새 프로젝트는 Play 전용 `kids-*.ipad.spec.ts`·`play-*.ipad.spec.ts`만 선택한다.

로컬 앱의 정적 미디어를 제공하는 서버를 `PLAYWRIGHT_BASE_URL`로 지정한 뒤 실행한다. 아래 UI 전용 검사는 앱 화면을 자체 fixture로 대체하고 `/kids/` 미디어 GET만 허용한다. 실제 로그인·DB 저장·실제 날짜 경과를 검증하는 명령은 아니다.

```powershell
$env:PLAYWRIGHT_BASE_URL='http://localhost:3000'
pnpm --filter web exec playwright test tests/e2e/play-expansion.ipad.spec.ts tests/e2e/play-activity-safety.ipad.spec.ts tests/e2e/kids-audio-recovery.ipad.spec.ts --project=galaxy-tab-chromium-landscape --project=galaxy-tab-chromium-portrait --workers=1
pnpm --filter web exec playwright test tests/e2e/play-expansion.ipad.spec.ts --grep 'tablet touch and rotation' --project=ipad-webkit-landscape --project=ipad-webkit-portrait --workers=1
```

새 회전 검사는 마우스 click 대신 브라우저의 실제 touchscreen 입력으로 첫 그림을 고르고 방향을 바꾼다. 선택 유지·중복 선택 차단·단일 완료 응답, 두 방향의 64px 이상 홈 그림 메뉴와 터치 복귀를 확인한다.

### 실물 기기에서 남은 확인

실물 iPad Safari·갤럭시탭 Chrome에서 각각 기기/OS/브라우저 버전과 아래 결과를 남긴다. 에뮬레이션이나 가짜 마이크를 실물 수용으로 표시하지 않는다.

- 첫 재생 단추 후 실제 스피커로 안내·낱말·책 음원이 들리는지, 이어폰을 바꿔도 복구되는지.
- 기존 보호자 패드 준비에서 실제 마이크 허용·거절·재시도, 기기 녹음과 다시 듣기. 아이 목소리는 서버에 전송하지 않는다.
- 홈 화면 설치 후 실행, 홈 버튼/앱 전환 뒤 복귀, 화면 잠금 뒤 복귀 시 이전 음원·녹음이 겹치지 않는지.
- 코스 도중 방향 전환, 실제 손가락/펜 따라 쓰기, 브라우저 탭 종료 후 같은 활동 이어하기.
- 실제 다음 날 다음 코스 하나만 나타나는지. 쉰 날 뒤에도 밀린 코스가 쌓이지 않는지.

### 어린이 1주 관찰 순서

보호자 설정·동의는 기존 흐름으로 먼저 끝낸다. 이후 5~8세가 도움 없이 다음 행동을 찾는지 본다. 정답을 알려 주거나 단추를 대신 누르기 전에 멈춘 화면과 도움 횟수를 기록한다. 실제 참여자가 없으면 아래 결과는 미실행으로 둔다.

| 날 | 관찰 장면 |
| --- | --- |
| 1 | 배치 평가 → 홈 → 오늘 코스 → 끝 화면 |
| 2 | 활동 중 닫기 → 다시 열어 같은 활동 이어하기 |
| 3 | 오답·소리 다시 듣기·복구 단추를 스스로 찾기 |
| 4 | 방향을 바꾸고 따라 쓰기·말하기 계속하기 |
| 5 | 유닛 퀴즈와 필요할 때 보충 흐름 |
| 6 | 그림책·나의 방·새 공간에서 홈으로 돌아오기 |
| 7 | 원하는 공간을 스스로 고르기·다시 하고 싶은지 관찰 |

기록은 익명 참여 코드, 날, 기기/방향, 멈춘 화면, 어른 도움 횟수, 완료/이어하기 여부, 관찰 메모로 한정한다. 이름·생년월일·얼굴 사진·목소리 파일을 테스트 산출물이나 저장소에 넣지 않는다. 7일 관찰과 실물 두 기기 확인을 마친 뒤에만 4단계 완료 여부를 판정한다. 섬 2~6 대량 생산은 이 수용 뒤 진행한다.

## 5단계 일부 — 보호자 계획·커리큘럼 미리보기

- 학습 요일은 ISO 월요일 1~일요일 7 중 한 개 이상, 중복 없이 저장한다. 선택한 시작/마침은 한국 시간의 같은 날 안에서 시작보다 마침이 늦어야 한다. 시간대를 비우면 두 값 모두 NULL이다.
- 가족의 선호 계획이며 다른 날 학습을 막지 않는다. 알림 발송·밀린 코스 생성·숙달 값 저장은 하지 않는다. 기존 하루 한 코스·시간 제한·방 설정을 유지한다.
- 개발 DB 적용 전에는 계획 편집이 비활성화되고 준비 중 안내를 표시한다. 2026-12-08 정확한 SHA 승인 뒤 `20261208160000_play_learning_schedule.sql`과 `learning-schedule-checkpoints.sql`을 개발 DB에 적용했다(원장 `20261208014953`). 다른 환경에서는 별도 승인·적용이 필요하다. 편집을 비활성화하고 기록을 보존하는 방식으로 복구한다.
- 커리큘럼 미리보기는 발행 꾸러미와 현재 V0/kid_safe·미디어 검사를 통과한 코스에서만 유도한다. 묶음/유닛 선택에 따라 실제 낱말·코스 수와 kids 표기가 확인된 책 활동을 보여 준다. 퀴즈 정답·활동 정답·원문을 미리보기 데이터로 보내지 않는다. 책 활동 수는 도서관의 중복 제거 도서 수와 구분한다.
- UI 회귀: `tests/e2e/play-guardian-planning.ipad.spec.ts`를 Chrome·iPad WebKit·Galaxy Tab Chromium 가로/세로 프로젝트로 실행한다. 실제 컴포넌트와 국소 저장 콜백을 쓰며, 브라우저 검사만으로 실제 로그인·DB 저장 성공을 주장하지 않는다.
실제 저장 수용은 승인된 개발 DB 적용 뒤 `node scripts/kids/expansion/live-schedule-acceptance.cjs --run-dev-write`로 실행한다. 정상 비공개 개발 계정 로그인과 보호자 확인을 거쳐 기존 합성 UI 프로필만 선택한다. 두 가지 계획을 저장하고 새 탭/전체 새로고침에서 지속을 확인한 뒤 처음 화면에서 읽은 요일·시간으로 정상 UI 저장·재조회를 한다. 기존 행의 존재 여부는 UI로 알 수 없으므로 추정하지 않는다. 원래 설정 행이 없었다면 기본값으로 복구한 신규 행은 보존하며 삭제하지 않는다. 정상 홈 진입의 사용 시간 기록도 남을 수 있다. 계정·인증 파일·트레이스·목소리는 산출물에 쓰지 않는다. 기본 주소는 이 세션의 격리 로컬 서버 `http://localhost:3230`이며 운영 주소로 실행하지 않는다.

- `--project=desktop-chrome|ipad-webkit-landscape|ipad-webkit-portrait`로 한 환경만 재실행할 수 있다. 프로필 선택 뒤 정상 GET으로 쿠키·레이아웃 갱신을 마친 다음 계획을 편집한다.
- `--recover-audited-default-ui-values`는 적용 전 체크포인트에서 해당 합성 프로필의 원래 값이 전 요일·미지정 시간임을 확인한 경우에만 쓴다. 중단된 실행의 값을 정상 UI로 먼저 복구하며 일반 재실행의 원본 값을 추정하는 옵션이 아니다. 실패 시 원복 결과도 확인하고, 실패/중단을 통과로 기록하지 않는다.

## 보호자 손 배치·움직임 설정

- 보호자 확인 뒤 「손에 맞는 배치와 움직임」을 연다. 손 배치는 `everyen-play-handedness`의 `left/right`만 읽고, 이 브라우저의 Play 프로필들이 함께 쓴다. 글자·답·획 좌표를 뒤집지 않는다. 저장 차단 시 현재 화면 적용만 유지하고 다시 열 때 확인하도록 알린다.
- 움직임은 공용 `DevicePreferences`와 같은 저장·표시 계약을 재사용한다. 기기 설정 따르기/더 줄이기를 제공하며 OS 모션 감소와 페이드를 유지한다. 녹음·진행·별·숙달·서버 설정을 저장하지 않는다.
- UI 회귀는 `tests/e2e/play-accessibility.ipad.spec.ts`를 Chrome·iPad WebKit·Galaxy Tab Chromium 가로/세로에서 실행한다. 실제 활동과 보호자 컴포넌트를 사용하지만 계정/DB 수용은 아니며 실물 기기·어린이 사용성은 별도다.
- 워크시트 원천은 `everyen-play:0` 같은 `series:band` 주소로 연결한다. 브랜드 지문을 ID로 쓰지 않는다. 실제 발행·V0·Play 시리즈·빈 검수 실패 배열·현재 브랜드를 새로 검사하며, 준비되지 않은 교재를 기기에서 임의 생성해 대체하지 않는다.


## 보호자 앱 안 학습 알림함

- 기존 보호자 확인 뒤 학습 기록에서 연다. 시작·완료는 기존 소유권 검사를 통과한 코스/개정 기록으로 만들고, 지난주 월~일 리포트는 실제 근거가 있을 때 다음 월요일 09시(한국 시간)부터 표시한다. 최근 30개와 기준 시각을 보여 준다. 미확인은 빈 목록과 구분한다.
- 알림함은 화면에서 기록을 불러올 때 갱신되는 읽기 전용 계산이다. 별도 DB 저장·읽음 상태·예약 발송·푸시·외부 메시지는 없다. 실패하면 이전 목록의 기준 시각과 함께 알리고 재시도할 수 있다. 자녀별 화면 분리와 저장 전 사용 시간 선택을 보존한다.
- 원답·녹음·자녀 ID를 알림 데이터나 분석 이벤트로 추가하지 않는다. 주간 리포트의 첫 독립 응답 정답 수는 숙달 점수가 아니다.
- `tests/e2e/play-guardian-notifications.ipad.spec.ts`는 실제 KidsGuardian과 projectKidsRewards에 고정 원천 기록·국소 재조회 콜백을 연결해 Chrome·iPad WebKit·Galaxy Tab Chromium 가로/세로를 검증한다. 실제 로그인·DB·실물 수용 및 알림 전달 성공의 증거로 사용하지 않는다.

## 보호자 워크시트 — 기존 교재 공장의 두 쪽 원본

2026-12-08 최종 개발 상태: 정확한 SQL/SHA 승인 후 원자 발행 함수(version `20261208090037`)를 적용하고 기존 UI를 1회 재시도해 30유닛·60쪽을 발행했다. `--expect-published` 실제 보호자 검사에서 30개 원본 SHA/보안 헤더와 세 접근 경계를 통과했다. 과거 실패 승인 1건과 성공 승인 1건은 보존했다. 필요 시 철회/실행 비활성화는 미실행이며 아래의 승인 대기·미실행 문구는 준비 당시 이력이다. 완료된 발행을 반복하지 않는다.

- 30개 메타를 URL의 `.eq(colophon, ...)` 조건에 넣으면 개발 서버 앞단이 HTTP414로 거절한다. `20261208190000_play_worksheet_publication.sql`은 서버 전용 POST RPC에서 전체 JSONB를 비교하고 승인/발행을 원자 저장하는 보정안이다. 새 정확한 SQL/SHA 승인 전 미적용이며 함수가 없으면 UI는 기록을 추가하지 않고 실패한다. 최초 승인 UI 1회에서 남은 승인 1건·rendered 상태는 보존했다. 새 적용 승인 범위에는 기존 UI 1회 재시도(성공 승인 1건 추가)와 체크포인트를 포함한다. 실패 시 기존 UI 철회를 먼저 하고 `worksheet-publication-disable.sql`로 새 함수 실행만 비활성화할 수 있다. 함수·자료·학습 기록은 삭제하지 않는다.

- 읽기 전용 실제 전달 수용은 로컬 서버에서 `node scripts/kids/expansion/live-worksheet-acceptance.cjs --expect-rendered`로 미발행 30개 차단을 확인한다. 별도 승인된 기존 어드민 발행 뒤에는 `--expect-published`로 30개 원본 SHA·비공개 캐시/스크립트 금지·내려받기 헤더를 확인한다. 두 모드 모두 기존 정상 보호자 로그인과 소유 프로필·익명/비소유 경계를 사용하며 발행·학습/프로필 저장은 하지 않는다. Auth 세션 기록은 발생할 수 있다. 계정·쿠키·트레이스를 산출물로 쓰지 않는다. loopback 앱과 개발 프로젝트만 허용하고 `PLAY_ACCEPTANCE_BASE`로 로컬 포트만 바꾼다. 발행 모드는 아직 실행하지 않았다.

### 섬 1의 30유닛 초안 생산

2026-12-08 개발 DB 상태: 새 등록·체크포인트·필요 시 복구 SQL의 정확한 SHA 대화 승인 후 등록을 적용했다. 현재 기본 번들은 `sound-island-launch:3`, 워크시트 활성 명세는 s1-r2 30건·상태는 **rendered**이며 기존 대표 원본은 이력에 보존했다. 전후 학습 기록 전체 지문은 동일했고 복구는 실행하지 않았다. 아래 SQL 생성 설명의 승인 조건은 유지하며, 기존 적용 SQL을 다시 생성하거나 별도 어드민 발행을 등록 승인으로 대체하지 않는다. SQL 파일의 DRAFT 머리말은 승인 바이트 보존을 위한 제안 당시 기록이다.

- `pnpm --filter web exec tsx --tsconfig tsconfig.json ../../scripts/textbook/play-worksheet.mts batch --revision s1-r2`는 원천 꾸러미와 `worksheet-plans.json`을 대조해 30유닛·60쪽을 비공개 `content/play-worksheets`에 만든다. 유닛의 V0 위치·낱말 부분집합·순서 있는 코스/퀴즈 개정에 결속한다. 새 SQL·DB 쓰기·발행은 없다. 로컬 명세는 현재 사전 적합성의 증거를 대신하지 않으며 발행 때 다시 확인한다.
- schema 1 대표 원본과 검수 해시는 유지한다. schema 2는 자체 흑백 선화의 그림 잇기·색칠 16유닛, 보호자와 뜻을 말하고 직접 그리는 창작 14유닛이다. 색·수량·가족 관계·감정·반대말을 모호한 그림의 정답으로 강요하지 않는다. 창작 칸은 아이가 그리는 활동이며 정오표·그림 평가·숙달 기록이 없다.
- 재실행 안전: 전체 파일을 쓰기 전에 기존 바이트를 비교하며 같은 파일 61개는 재사용한다. 하나라도 다르면 새 개정이 필요하다. 누락된 개정 인자는 쓰기 전에 거절한다. 중단 후에는 같은 명령으로 동일 바이트를 재사용하며 기존 원본을 삭제하지 않는다. 초기 s1-r1은 팔·다리·발의 형태 보정 전 로컬 초안이고 등록·발행 대상이 아니다. 검증 대상은 s1-r2다.
- 생성 명령의 초안은 `review:null`, `reviewed:false`, `published:false`다. 이후 제작과 분리된 검수자가 실제 PDF 두 쪽·명세·원본·보호자 안내를 유닛별로 검토한다. 자동 검사를 독립 내용 검수나 발행 승인으로 바꾸지 않는다. 기존 `verify --entry`와 `/admin/csat/press`가 현재 원문·안내·독립 검수·V0/kid_safe·유닛 개정·브랜드·빈 실패 배열을 확인한다. 기존 대표 한 건의 SQL 승인을 이 30건에 재사용하지 않는다.
- 검수 가져오기는 `play-worksheet.mts reviewed --revision s1-r2 --reviews <검수자 A.json> --reviews <검수자 B.json>`이다. 정확히 30개 고유 유닛·서로 다른 제작자/검수자·현재 원문 해시·읽을 수 있는 근거를 확인한다. 현재 s1-r2는 두 독립 검수자가 15유닛씩 실제 60쪽을 확인한 `.reviewed.json` 30개와 전체 목록이 있다. AI 내용·인쇄 이미지 검수이며 인증 어드민 발행·사람·실물 프린터·아동 연구의 증거가 아니다. 같은 바이트 재실행은 안전하다. 인코딩 교정은 원검수자가 복원한 기록을 `--refresh-review-notes`로 가져오며 notes 외의 식별자·해시·checks가 다르면 거절한다. HTML이나 승인 SQL을 이 옵션으로 덮지 않는다.
- `prepare-play-worksheet-batch.mts`는 등록 제안을 만들고, `--delta-review <독립 번들 검토.json>`이 있어야 등록·복구 SQL을 생성한다. 현재 개발 DB의 대표 원본/rendered 상태·기본 번들 2와 정확히 맞는 경우에만, 새 30개를 활성 명세로 하고 기존 원본을 이력에 보존한다. 새 번들 3은 자료 참조와 개정만 바꾸며 150코스·30퀴즈는 보존한다. 복구 시 기존 명세를 다시 활성화하고 새 30개는 이력에 보존하며 번들 3도 지우지 않는다. 별도 발행되거나 메타/릴리스가 어긋나면 적용·복구 모두 거절한다. 세 SQL은 새 대화 승인 전 미적용이며, `worksheet-batch-checkpoints.sql`의 before와 after/diff는 적용 전·후로 나누어 실행한다.
- `tests/e2e/play-worksheet-batch.ipad.spec.ts`는 30문서 모두를 Chrome·iPad WebKit 가로/세로에서 인쇄 미디어로 확인한다. 페이지/푸터 겹침·추적 글자 범위·그리기 공간을 검사하고 Chrome에서 30개 PDF를 만든다. 실제 프린터·로그인 전달·DB 발행 검증과 구분한다.

- `pnpm --filter web exec tsx --tsconfig tsconfig.json ../../scripts/textbook/play-worksheet.mts preview --unit sky-things --revision <새 개정>`으로 로컬 초안을 만든다. 이 대표 틀은 해·달·별만 지원한다. 같은 바이트는 재사용하고 다른 바이트의 기존 개정을 덮지 않는다. 일반 독해 조판기로 Play 자료를 대신 만들지 않는다.
- 초안은 `apps/web/content/play-worksheets`에 보관한다. public 경로가 아니므로 미발행 원본을 URL로 열 수 없다. `verify --entry <검토 완료 JSON>`은 현재 명세·보호자 안내·원본 해시와 두 쪽 렌더 결과의 결속을 확인한다. 생성·검증 CLI는 DB를 읽거나 쓰지 않는다. 로컬 명세만으로 사전 적합성이나 발행을 승인하지 않는다.
- r2는 첫 장의 낱말 잘림·좁은 쪽번호 간격을 보정했다. 별도 제작 에이전트와 Root의 독립 AI 검토를 구분해 기록했다. 실제 Chromium 인쇄 PDF의 A4 두 쪽과 PDFium 렌더를 직접 확인했다. 사람 검수·어린이 사용성·물리 프린터 수용은 아니다.
- `prepare-play-worksheet-registration.mts`는 검토한 원본에서 `worksheet-registration.sql`만 생성한다. 기존 교재 표에 V0/목록 1번의 **rendered** 행을 등록하고, 발행 코스·퀴즈 본문을 보존하는 꾸러미 개정 2에 자료 ID만 연결하는 제안이다. 워크시트를 published로 만들지 않는다. `worksheet-registration-rollback.sql`은 기존 개정 1로 연결만 되돌리고 모든 기록을 보존한다. 두 SQL은 정확한 대화 승인 전 적용하지 않는다.
- 발행은 기존 `/admin/csat/press`가 맡는다. 현재 유닛·코스·퀴즈 개정 지문, V0/kid_safe, 독립 검토, 보호자 안내, 비공개 원본 바이트, 자동 검사와 빈 실패 배열을 다시 검사한다. 검사 뒤 원본·규격·자동 검사 결과가 바뀌면 발행 상태를 바꾸지 않는다. 실패한 자료를 철회할 수는 있다. 성인 문항 수·3인 페르소나 수를 만들어 넣지 않는다.
- 보호자 목록과 `GET /everyen/play/worksheets/[id]?childId=<UUID>`는 로그인·자녀 소유권·현재 발행/원천 연결과 실제 원본 해시를 확인한다. 미리보기는 스크립트를 금지하고, 인쇄는 같은 HTML의 브라우저 인쇄 기능을 사용한다. 내려받는 형식은 HTML이다. 보기·인쇄·내려받기는 진행·별·숙달을 저장하지 않는다.
- UI 회귀 `tests/e2e/play-guardian-worksheets.ipad.spec.ts`는 실제 두 쪽 원본과 컴포넌트를 Chrome·iPad WebKit·Galaxy Tab Chromium 가로/세로에서 확인한다. 패드 폭에 맞춘 미리보기는 인쇄 원본을 바꾸지 않는다. 임시 로컬 서버의 내려받기·인쇄 호출 검증은 실제 Auth/DB 또는 물리 프린터 수용과 구분한다.
