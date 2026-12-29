# Routes Map

움직이는 교재(2026-12-24 · 미리보기): `/study/[book]/[unit]`은 책을 PDF로 내려보내지 않고 한 단원을 손으로 다루는 지면으로 연다. 지금 여는 것은 고등 구문 `h-syntax-1`의 `u01`·`u02`·`u03`·`u09`이고 모두 `preview`라 활성 admin/curator와 합성 계정에만 열린다(그 밖·확인 실패는 404). 로그인은 기존 보호 목록(`/study`)이 요구한다. 공개 자료(`src/content/textbook-viewer/<책>/<단원>.public.json`)에는 연습 문장의 자리만 있고, 혼자 하기·다시 만날 문장의 답과 풀이는 서버의 `key.json`에만 있다. `POST /api/textbook-viewer/attempt`는 서버가 채점해 기록한 뒤 판정을, 문장을 마친 뒤에만 풀이를 돌려준다. `POST …/help`는 연습의 단서(1)·풀이(2)를 주고 그 세션의 도움 수준으로 남긴다. `POST …/finish`는 꾸미는 말의 갈래마다 다시 만날 날(1·3·7일, KST)을 정하며 몇 번 보내도 한 번만 예약한다. 셋 다 화면을 연 계정이 다르면 409, private/no-store다. 기록은 기존 `learning_attempt_submit`·`learning_session_apply`에 `task_key=textbook:<책>:fold`로 남고 「내 복습」과 기출 노출 원장은 이 행을 읽지 않는다. [설계](./textbook-factory/viewer/DESIGN.md) · [구현](./textbook-factory/viewer/IMPLEMENTATION.md).
둘째 책(2026-12-25 · 미리보기): 예비중 `e-bridge-1`(Story Bridge 1)의 `u03`·`u05`·`u09`는 바꾸기(`swap`) 엔진으로 연다. 주소·권한·세 API·예약 규칙은 위와 같고 기록은 `task_key=textbook:e-bridge-1:swap`으로 남는다. 답(`answer`·`clue`)과 혼자 하기 문장의 장면은 공개 자료에 없다.

교재 신규 로컬 제작(2026-12-17): `POST /api/admin/csat/local-production`은 개발 환경에서만 활성 admin/curator의 실제 UID·같은 Origin·JSON 600KB 이하로 처리한다. `packet`→`import`→`resume`→별도 인증 계정의 `review`→`preview`/`feedback`을 지원한다. `retry`는 결속된 검수의 실패/보류 문항만 교체하고 성공 문항 해시를 보존한다. 패킷·import·검수는 `/work/everyen-factory`의 불변 비공개 파일이며 DB에 쓰지 않는다. `/admin/csat/new/fast`에서 원문 주문·참조 복원·검수·연습을 진행한다. 정답을 담은 resume·teacher HTML은 관리자 전용이다. 계정 분리와 데이터 해시는 서버가 검사하지만 AI 모델 신원은 별도 증거로 확인해야 한다. 과거 참조는 과거 판본이며 새 판본은 신규 검수가 필요하다. 운영 환경·권리 승인·발행·앱 공급·숙달 반영은 지원하지 않는다.

교재 로컬 샘플(2026-12-17): `POST /api/admin/csat/local-sample`은 활성 admin/curator·같은 Origin·JSON 600KB 이하에서 `preview`(교재 한 권의 유형/근거 검사·학생용/교사용 HTML·정답 없는 연습 데이터)와 `feedback`(정확한 교재 SHA-256·활동 ID·응답에 대한 해당 문항 해설)을 제공한다. 관리자 전용 로컬 비교 연습이며 DB 쓰기·권리/검수 승인·앱 공급·숙달 반영은 없다. `/admin/csat/new/fast`에서 열고 내려받는다. 기존 FAST API의 `local_preview`는 명시적인 합성 원저작 묶음의 화면 미리보기만 허용하며(`local_export`는 거절) 일반 원천 조회 경로를 대체하지 않는다.
Play 화면 갤러리(2026-12-13): `/admin/play/gallery`는 실제 Play 컴포넌트(동료 11명 1~5단계·진화 연출·핍 포즈·성장 나무·집·정원·시장·박물관·탐험·계절 이벤트·상점/보상/돌봄·아이템 전체·모션(@keyframes) 목록·글자 섬 낱말 그림)를 성장 예시 5단계(`lib/play-content/gallery-presets.ts`, 고정 값)로 그려 패드 세로/가로 틀에서 검토한다. 활성 admin/curator 전용이며 API·DB·학습 기록 쓰기가 없다. 기기 저장은 `gallery-preview-<예시>` 이름으로만 쓰고 화면의 「기기 저장 비우기」로 지운다.


Play 큐레이션 허브(2026-12-13): `/admin/play/curation?tab=board|video|books[&stage=<단계>][&book=<uuid>][&bundle=<uuid>]`는 Play 로 가는 자료(영상 원천 후보·열린 영상 수업·StoryWeaver 은행 책·Play 판·책 꾸러미)를 원천 확보 → 후보 검토 → 승인 → 제작 → 검수 → 제공 시작 → 제공 중 단계로 보고(`lib/play-factory/curation-board.ts`, 조회 때 계산·저장 없음), 할 일을 누르면 같은 화면의 작업 탭이 그 항목을 연 채로 열린다(`book`=책 작업대에서 그 책 열기, `bundle`=꾸러미 불러오기). 책 작업대는 `GET /api/admin/play/shelf?workbench=1`(은행 StoryWeaver 책 · 책 단위 큐레이션 판정 · 판/꾸러미 상태)과 `GET …?workbench_book=<uuid>[&unit=<id>]`(쪽 · 유닛 맞춤 · 가리킬 낱말 후보 · 판 초안, 읽기만)를 쓰고 저장은 기존 `submit_edition` 이다. 쓰기 API 는 새로 없고 기존 `/api/admin/play/video-sources` · `open-video-lessons` · `shelf` 를 그대로 쓴다. 활성 admin/curator 전용. [설계](./vocaflow-2.0/STORYWEAVER_PLATFORM_PLAY_DESIGN.md#8-2026-12-13-현황과-학습-내용-활용-방안).

Play 영상 원천 큐레이션(2026-12-12): `/admin/video`의 everyEn Play 공정 패널이 `GET/POST/PATCH /api/admin/play/video-sources`를 쓴다. 활성 admin/curator 전용이며 `GET`은 원천 정책·후보 목록·후보별 관문 판정을 반환한다. `POST {input}`은 후보 등록, `PATCH {id,input}`은 내용 수정(권리 지문이 바뀌면 후보로 복귀), `PATCH {id,action,reason?}`은 `screen|approve|hold|reject|reopen` 판정이다. 쓰기는 같은 사이트 요청·실제 로그인 계정·본문 64KiB 이하를 요구하고 등록자의 자기 승인을 거부한다. 응답은 private/no-store다. 파일을 내려받지 않고 주소만 저장한다. 승인 후보는 Play 조립에서 `open_video` 원천으로 연결한다. [설계](./vocaflow-2.0/PLAY_VIDEO_SOURCES.md).

Play 열린 영상 수업(2026-12-13): 같은 패널이 `GET/POST/PATCH /api/admin/play/open-video-lessons`를 쓴다. `GET`은 개정 목록, `POST {draft,candidateId}`는 새 개정(검수 대기), `PATCH {id,action:'approve'|'reject',note,evidence}`는 제작자 아닌 계정의 검수, `PATCH {id,action:'publish'}`는 발행 관문 재확인 후 제공, `PATCH {id,action:'withdraw',reason}`은 제공 중지다. 아이 화면은 `GET /api/kids/open-videos?childId=<uuid>`(보호자·아이 소유 확인, Bearer 허용, private/no-store)로 제공 중 개정만 받아 극장 공간 「열린 영상관」에 보여 준다. [설계](./vocaflow-2.0/PLAY_VIDEO_SOURCES.md#6-열린-영상-수업--play_open_video_lessons-2026-12-13).

Play 이야기 로컬 발행·제공(2026-12-08): 기존 `/admin/play/story-preview`의 발행 작업대가 `GET /api/admin/play/story-publication?id&revision&briefHash`로 현재 관문·발행/철회 이력을 읽는다. 같은 API의 `POST`는 활성 admin/curator·실제 인증·동일 Origin·실제 16KiB 이하 본문·정확한 키를 요구한다. `publish`는 locator와 `receiptHash,reviewSetHash,previewHashes:{landscape,portrait}`를 현재 파일·독립 검수·양방향 확인·V0/kid_safe에 재결속해 불변 로컬 카탈로그에 저장한다. `withdraw`는 locator와 `publicationHash,reason`으로 20~2000자 근거를 보존하며 삭제하지 않는다. 자료 관문 실패 시에도 기존 발행을 철회할 수 있다. 재시도는 같은 기록을 보존하고 철회한 개정은 다시 발행하지 않는다. 응답은 private/no-store·nosniff이며 DB 꾸러미·운영 배포는 자동 변경하지 않는다.

`GET/HEAD /api/kids/story-media?childId&id&revision&publicationHash&file`는 정상 보호자 계정·선택 자녀 소유권과 가장 높은 활성 발행 개정의 현재 파일·검수·양방향 확인·V0/kid_safe·철회를 확인한다. 정확한 다섯 쿼리와 `file=image|scene-1|scene-2|scene-3|scene-4`만 허용한다. GET은 단일 바이트 범위 206·잘못된 범위 416, HEAD는 Range를 무시한 전체 헤더/빈 본문을 반환하며 private/no-store·nosniff다. 극장·매거진은 같은 서버 목록의 ID·개정·발행 SHA를 사용한다. 최신 개정이 철회·손상되면 이전 개정이나 같은 ID의 정적 이야기로 되돌아가지 않는다.

Play 이야기 패드 미리보기(2026-12-08): `/admin/play/story-preview?id=<이야기 ID>&revision=<제작 개정>&briefHash=<명세 SHA>`는 내용 검수된 실제 원화·네 음원의 학습자 극장을 재사용한다. 기존 품질 판정 작업대에서 현재 관문이 approved_for_preview일 때 연결한다. `GET /api/admin/play/story-preview`는 같은 세 쿼리만 받고 현재 파일·독립 검수 묶음을 재검증해 현재 방향별 확인을 반환한다. `POST`는 같은 locator에 `receiptHash,reviewSetHash,orientation,engine,viewport,scenes,audio,repeat,returned,notes`를 더한 정확한 필드와 동일 Origin·실제 본문 32KiB 이하를 요구한다. 활성 admin/curator·실제 인증 계정만 허용하고 인증 우회를 거부한다. 응답은 private/no-store·nosniff다. 현재 SHA에 결속한 가로/세로·600~3000px viewport·네 장면/음원·따라 말하기·복귀와 20~2000자 근거를 불변 로컬 작업자 확인으로 보존한다. WebKit은 작업자 신고이며 브라우저 자동 증명이 아니다. 재제출은 재실행 안전하고 검수 변경 시 이전 기록을 보존하되 현재 방향 완료에서 제외한다. DB·학습자 기록·음성 업로드·발행은 없다.

Play 이야기 독립 검수(2026-12-08): 기존 `/admin/quality/judge?story=<id>&storyRevision=<개정>&storyHash=<명세 SHA>`에 실제 입고 자료의 검수 작업대를 둔다. `GET /api/admin/play/story-review?id&revision&briefHash`는 영수증·제작자·해시 결속 판정 이력과 집계 상태를 반환한다. 선택적인 `file=image|scene-1|scene-2|scene-3|scene-4`만 실제 비공개 PNG/WebP/WAV를 반환한다. 활성 admin/curator·실제 로그인 계정만 허용하고 인증 우회·임의 경로·중복 쿼리를 거부하며 응답은 private/no-store·nosniff다. 같은 API의 `POST`는 정확한 `{id,revision,briefHash,receiptHash,model,checks,notes}`와 동일 Origin·실제 본문 64KiB 이하를 요구한다. 제작자는 기존 정상 입고 계정으로 불변 기록하고 자기 검수·제작자 미확인·클라이언트 행위자 위조는 거부한다. 다섯 내용 항목의 pass/fail/unknown을 현재 파일 해시에 결속해 보존하며 동일 제출은 재실행 안전하다. 수정 필요 기록이 하나라도 있으면 새 개정이 필요하다. GET 미디어는 전체 파일 해시 검증 후 단일 바이트 범위 206·잘못된 범위 416을 지원하며 HEAD는 Range를 무시하고 전체 헤더/빈 본문을 반환한다. 전체 통과도 미리보기 검수 통과이며 DB 발행·학습자 연결은 후속이다.

Play 이야기 입고(2026-12-08): `POST /api/admin/play/story-assets`는 활성 admin/curator·동일 Origin 전용 multipart 입고다. 전체 스트림 30MiB, 정본 제작 요청·현재 V0/kid_safe, 실제 2:1 PNG/WebP 하나와 네 PCM WAV를 검사해 로컬 비공개 검수 대기 영수증을 반환한다. 중복 필드·변조·기존 바이트 충돌을 거부하고 같은 자료 재시도는 기존 입고를 반환한다. 응답은 private/no-store이며 DB·학습자 꾸러미·공개 미디어 URL을 만들지 않는다. `/admin/play`와 `/admin/compose`의 Play 영역에서 같은 입고 작업대를 사용한다.

Play 오프라인(2026-12-08): `/everyen/play/offline`은 계정 데이터가 없는 공개 정적 셸이며, 보호자가 기기 암호를 입력해야 암호화 IndexedDB의 코스·응답을 연다. `GET /everyen/play/offline-data?childId=<UUID>`는 보호자 로그인·자녀 소유권과 기존 V0/kid_safe·개정·시간/평가 관문을 통과한 오늘 코스 및 같은 유닛 다음 코스의 공개 자산 SHA-256/크기를 반환한다. `POST /everyen/play/offline-sync`는 같은 Origin·JSON 16KiB·계정/자녀 결속·순차 응답 7개 이하를 검사하고 기존 저장 함수로 서버 재채점한다. 저장 전후 원시 첫 응답이 정확히 같아야 확인한다. 두 API는 private/no-store이며 서비스 워커가 캐시하지 않는다. `/everyen-play-sw.js`는 보호자 준비 시에만 `/everyen/play` 범위로 등록하고 공개 셸·허용된 미디어·Next 정적 파일만 전달한다. 다른 기기 응답과 충돌할 때의 암호화 보관·내려받기는 기기 안에서만 동작하며 서버 기록을 바꾸지 않는다.

Play 공용 어드민 연계(2026-12-08): 기존 `/admin/curriculum`·`/admin/curriculum/rungs`·`/admin/curriculum/age-band?asset=play`에 같은 유닛/개정의 공급과 적합성 작업을 표시한다. `/admin/quality/gates`·`/admin/quality/judge?draft=<id>`에서 처리한 판정을 `/admin/play?draft=<id>` 조립·발행이 다시 확인한다. 기존 낱말·도서·재저작·장면·영상·교재 공정에는 Play 초안과 원천 ID를 표시한다. `/admin/users`·`/admin/users/guardians`·`/admin/users/consents`는 보호자 확인 원기록을, `/admin/analytics`는 노출과 평가 시도를 구분한 실측을 제공한다. `/admin/reports`는 설정 화면으로 넘기던 경로에서 읽기 전용 Play 원기록 집계 보고서로 전환한다. 조회 실패는 0이 아니다.

everyEn Play 확장(2026-12-08): `/everyen/play/assessment?kind=placement|promotion&level=<content-position>`는 보호자 인증·선택한 자녀의 서버 평가를 제공한다. `/admin/play`는 활성 admin/curator 전용 명세·조립·검토·발행 작업대, `/admin/play/preview/[id]`는 같은 권한의 5일·퀴즈 미리보기다. `POST /api/admin/play`와 `POST /api/admin/play/preview`는 같은 Origin·역할·개정·내용/미디어 해시를 확인한다. 미리보기는 학습 기록·별·숙달을 쓰지 않는다. 홈의 지도·도서관·극장·챈트·단어·놀이터·스티커·우편함은 같은 Play 셸 안에서 열린다. DB 발행 전환은 `PLAY_BUNDLES_ENABLED`로 분리한다.

Play 워크시트: `GET /everyen/play/worksheets/[id]?childId=<UUID>`는 보호자 로그인·자녀 소유권과 발행 꾸러미의 자료 연결, 교재 발행 상태·현재 규격·검수·원천 개정·실제 HTML 해시를 다시 확인하는 읽기 전용 전달 경로다. `download=1`은 같은 검증 뒤 인쇄용 HTML 첨부 파일을 내려준다. 비공개 원본은 public 아래에 두지 않으며 스크립트 실행·외부 전송·학습 기록 저장을 허용하지 않는다. 보호자 화면의 미리보기에서 인쇄를 실행한다.

Play 패드 앱 API(2026-12-10): `POST /api/play/v1/<PlayCommands 이름>` `{args}` · `GET /api/play/v1/home|course|complete`(웹 페이지와 같은 스냅샷) · `GET /api/play/v1/config`(로그인 불필요, 최소 앱 버전·기능 켜기). Bearer 전용(쿠키 미수용)·`X-Play-Child`·`Idempotency-Key`·닫힌 오류 코드·CORS는 `PLAY_APP_ORIGINS`(기본 `capacitor://localhost`). 기존 `POST /api/kids/usage` · `GET /everyen/play/offline-data` · `GET /everyen/play/records` · `POST /everyen/play/offline-sync`도 `Authorization: Bearer`가 있으면 같은 처리기를 토큰 맥락으로 실행하고(쿠키용 Origin 검사 생략), 없으면 기존 쿠키·Origin 경로 그대로다. 각 경로는 앱 사전 요청용 `OPTIONS`를 둔다. 상세 `docs/vocaflow-2.0/PLAY_APP_ARCHITECTURE.md` §3-10·3-11.

Play 기록 내려받기: `GET /everyen/play/records?childId=<UUID>`는 매 요청 보호자 로그인·자녀 소유권을 검사하고 해당 사용자의 RLS 클라이언트로 읽는다. JSON 첨부(`everyen-play-records`, version 1)의 `records`는 프로필·이전/현재 진행·퀴즈·활동 응답·시작·설정·구매·읽기·사용 세션/구간·즐겨찾기·칭찬·평가·과정 배정 15항목의 서버 보관 전체 기간이며 `counts`, `startedAt`, 범위·제외 항목·해석을 함께 제공한다. 기기 녹음/설정·다른 자녀/본 플랫폼 기록·교재 본문/정답표·인증정보는 제외한다. 명시 컬럼·고유 키 순서로 페이지 조회하고 오류·건수 변화·누락·중복·소유권 불일치 시 전체 요청을 실패시킨다. 항목별 순차 조회이며 원자적 DB 스냅샷을 약속하지 않는다. 400 입력/401 미인증/403 소유권/503 조회 실패, 성공·실패 모두 private/no-store, Cookie Vary와 nosniff를 적용한다. DB 쓰기·숙달 합산은 없다.

everyEn A4(2026-12-07): `/curriculum`은 로그인한 학습자의 활성 과정 경로를, `/dashboard`는 같은 진행 계산과 실제 유닛 점검/지원 근거를 읽는다. 유닛 탐색은 기록을 쓰지 않으며 과정 실행은 `/hub`로 이어진다. 기존 깃발 뒤 `/guardian`의 자녀 과정 요약은 매 조회에서 active 보호자 연결과 과정 적격성을 검증하고 진행 수만 제공한다. 새 라우트·DB 쓰기 권한은 없다. 상세 수용 범위는 [PROGRESS](./vocaflow-2.0/PROGRESS.md).

도서 팝업 미리보기(2026-11-30): `GET /api/library/books/[bookId]/preview`는 호출자 RLS로 `published`·`copyright_safe_in_kr=true`를 확인한 도서의 목차·첫 장·본문 해시에 결속된 삽화만 반환한다(`private, no-store`). 개인 text ID·장 지정은 받지 않고 등록·진도·단어 쓰기를 실행하지 않는다. RLS에 본문이 가려지면 명시적으로 배포한 《주홍색 연구》 첫 장 공개 샘플판만 `edition=public-sample`로 제공하며 화면에 판본·원문 출처를 표시한다. 그 밖의 책은 본문 준비 불가를 안내한다. 숨겨진 DB 본문을 권한 상승으로 조회하지 않는다. 목록/상세의 ‘본문 미리보기’에서 열며 닫으면 원래 상세와 초점으로 돌아온다.

Story 독서 서가 개정(2026-11-16): `/library/stories`는 시리즈→작품→쉬운 판/현대화 판으로 구성한다. `/library/stories/[releaseKey]?unit=0`은 미철회·권리 확인된 첫 회차를 익명에게 공개한다. `unit>=1`은 기존 인증 경로이며 로그인 복귀 주소에 해당 회차를 보존한다. `/api/admin/library/story/operations?kind=series|measurement&version=<uuid>` GET은 쿠키 active curator/admin만 시리즈·계측 보고를 읽는다(no-store). 기존 `/admin/curation?line=story`에서 현황·계측·편성·일괄 등록을 제공한다. [Story 계약](./LCP_STORY.md).
2026-11-27: 라인아트 애니메이션과 `GET /api/lineart/spec` 라우트는 영구 제거했다. 도서 읽기는 정적 삽화를 기본으로 사용하며, 2026-11-28부터 검수한 마스크 메타데이터가 있는 그림에만 선택형 부분 모션을 제공한다.

개발용 삽화 모션 비교(2026-11-28): `/dev/reader-motion?scene=treasure-sea|jungle-leaves|scarlet-laboratory&tech=canvas|gpu|rive|lottie|video`에서 같은 그림·조작으로 비교한다. `sceneMotion=off`는 정지 비교다. GPU는 Three.js 셰이더, Lottie는 실제 JSON·원화 레이어의 실시간 재생이다. Rive는 공식 CLI 이미지 메시의 MP4 렌더 미리보기이며 웹 런타임 `.riv` 연결은 미완료다(최신 CLI 내보내기에 로그인 필요). video는 GPU 모션을 로컬에서 미리 렌더한 무음 MP4로 AI 생성 영상이 아니다. 미디어·엔진은 보기 조작 때만 요청한다. 인증·진도·DB 쓰기 없이 동작하며 프로덕션에서는 404다. 보물섬·정글북은 표지 시험 자료이고 주홍색 연구는 실제 리더 장면이다. 새 기술들은 이 비교 화면에만 연결한다.

AI 검수 창작 등록 API(2026-10-21, 단계 2A): `POST /api/admin/csat/authored-ai-review`는 `{action:preview|register,set_bytes,receipt,evidence}`만 받는다. evidence는 Claude·Codex 각각의 원본 input/result/session이며 입력·출력 해시, 명시적 exited 상태와 request_id를 대조한다. preview는 읽기·검증만(미등록/미출시), register는 admin 본인 세션으로 등록→AI 결정→자격→승인한다(curator 쓰기403). 전체 Origin·JSON·400000 UTF-8바이트 제한, no-store, 형식400·검수불일치422·저장실패503. 공유 DB SQL 미적용 상태에서는 등록하지 못한다. 사람 검토 진술·외부 권리 부여는 생성하지 않는다.

Product Order 계보 API(2026-10-20): `/api/admin/csat/product-order-lineage` GET은 `user/workspace` UUID의 관리자·curator 조회, POST는 admin만 `register/link/withdraw`를 실행한다. Origin·JSON·크기를 제한하고 실제 정본·해시 검증을 통과한 신뢰 서버만 service RPC를 호출한다. 조회 미설치는 200 `not_installed`, 기록 미설치·DB 장애·결과 미확인은 503, 권한 403, 입력 400, 명시적 불변식 충돌 409다. 쓰기 응답은 `recorded_id/current=read_required/delivery=not_performed`이며 납품을 실행하지 않는다. 새 관리자 페이지·하위 메뉴는 없다. [계약](admin-restructure/product-order-lineage.md).

공장 주문 초안 API(2026-10-21, 단계 1A): `/api/admin/csat/factory-order-draft` POST는 admin만(curator 403) **읽기·계산만** 한다. 본문은 정확히 `demand_line_id`(UUID)·`expected_signature`(SHA-256)·`draft`(공장 `structuredOrderDraftSchema`, strict) 셋이며 사용자·Workspace·역할·수량·승인 필드는 400이다. 가드·Origin·JSON(415)·120000바이트(413)·형식 검사 뒤에만 서비스 롤로 `workspace_content_demand(_line)`·`learner_workspace`·최신 `csat_map_goal_version`·최신 `learner_workspace_plan`을 읽는다. 저장 canonical(정규 직렬화)·서명·줄 role/task/n·소유가 열과 다르면 409 `demand_integrity_mismatch`/`signature_mismatch`, Workspace 비활성·타인은 409 `workspace_inactive`, 목표·계획·정의 구판은 409 `stale_demand`, 줄·수요 없음 404, 조회 오류 503 `demand_unavailable`. 역할은 `guided_practice`만(그 밖 422 `role_not_supported`), 대응 후보 없음 422 `task_not_mapped`, 공장 오류는 422 `factory_validation_failed`+공장 코드(`PRODUCT_PLAN_STALE` 등), 대응 후보와 다른 제품군 422 `product_family_mismatch`, 주문에 학습자·Workspace id 포함 422. 성공 200은 `status=draft_prepared · persisted=false · lineage=not_registered · production=not_started · delivery=not_performed · mapping=candidate_unvalidated · registrable=false`와 수요 참조·spec·실제 `buildStructuredProductOrderDraft` order/order_hash/planning_hash·대응 후보·blockers다. 시각은 서버 경계에서 주입한다. DB 쓰기·계보 등록·생산·납품 없음.

두 API의 운영 호출부(2026-10-21, 1A R1): 읽기 전용 관리자 CLI `scripts/textbook/factory-order-draft.mjs`. `prepare --input <JSON> --out <새 파일>`은 factory-order-draft에 POST, `lineage --user <UUID> --workspace <UUID> --out <새 파일>`은 product-order-lineage에 GET만 한다(register/link/withdraw 없음). 관리자 세션 Cookie는 환경변수 `VOCAFLOW_ADMIN_COOKIE`에서만 읽고 출력하지 않으며, `--base-url`(기본 `http://localhost:3000`)은 http loopback origin만 허용하고 redirect는 차단한다. Origin·JSON 헤더를 보내고 입력은 120000바이트 상한. 출력은 새 파일에만(`wx`) 쓰며 실패·비200·형식 불일치면 산출물 0. 계보 기록·생산·납품을 만들지 않는다.

DCP 후보 입고 API(2026-10-21, 1C): `/api/admin/csat/dcp-admission` POST, 본문은 닫힌 모양 `action(preview|admit)·packet·output·output_sha256·review·rights?`뿐이다(그 밖 키 · userId/actor는 400). 가드·Origin(403)·JSON(415)·400000바이트(413) 뒤 서비스 롤로 원천 정책 정본 투영의 현재 기사 행과 같은 기사의 DCP 존재 수를 SELECT해 `planAdmission`을 다시 판정한다. `preview`는 관리자·curator, RPC·쓰기 없음, 200 `writes=not_performed`(판정 거절 409). `admit`은 admin만(curator 403) **관리자 로그인 세션**으로 `factory_dcp_admit`→`factory_dcp_qualify`를 부른다 — `real_admissible=false`(합성 수요·합성 정책)는 RPC 전 409 `not_admissible`; 권리 unknown은 후보만 등록하고 자격을 보류한다. RPC 미설치 503 `not_installed`, 예외 503. 출시 승인·D3 링크·학습자 납품은 하지 않는다(`release/delivery=not_performed`). 응답은 `no-store`. 운영 호출부: 같은 CLI의 `admission-preview --packet --output --review --out`(preview만 · 출력 sha256은 파일 bytes). 학습자 수신 API는 없다.

학습지도 v5 「목표까지」(2026-11-15 · **엔진 스위치 뒤 — 기본 꺼짐**): 화면 `/csat/goal`(`(app)/csat/goal/page.tsx` + `components/csat/goal/GoalReachScreen.tsx` · 로그인 · 서버 환경 변수 `CSAT_MAP_ENGINE=v5` 일 때만 열린다 — 꺼져 있으면 `/csat` 으로 돌려보낸다 · 들어오는 링크는 **스위치에 묶은** 기출 홈 지도 곁의 두 지도 안내 줄 · 기출분석공간 레일의 「목표까지」 뿐이다(S45 · `components/csat/home/GoalEntry.tsx` · 서버 레이아웃 `(app)/csat/layout.tsx` 가 `isV5()` 를 내려 줌 — 꺼지면 둘 다 그리지 않는다 · 매니페스트는 그대로 `lab` 이라 사이트맵에 나오지 않는다 · `link-graph-ratchet` 이 그 밖 파일의 링크를 막는다). 지도의 기준(고1 학력평가 · 고2 학력평가 · 고3 · 수능)을 고르고, 밖에서 푼 시험의 응답지를 넣어 채울 칸 · 계획 · 2주 점검 · 전망을 본다(문항을 내지 않는다). `GET /api/csat/goal-reach` — 200 `{view, checks, basicsImpact}` · `POST /api/csat/goal-reach` 본문 `{action, …}`: `basis`(기준 고르기) · `basis_goal`(고1 · 고2 기준의 목표) · `record_meta`(응답지에 딸린 정보) · `score_record`(점수만) · `sheet_precheck`(응답지 저장 전 — 같은 회차 · 같은 날짜의 기록이 이미 있는지) · `plan`(저장 · `rebuild`) · `keep_plan` · `done` · `after_check` · `check_start` · `check_submit` · `check_skip` · `check_method` · `place_check`(410 — 닫음). 스위치가 꺼져 있으면 두 메서드 모두 404(로그인 확인보다 앞) · 켜져 있으면 학습자 가드(`learnerContext`). 응답지 저장은 기존 `POST /api/csat/diagnosis/sessions`, 고3 · 수능 기준의 목표는 기존 `PUT /api/csat/diagnosis/map/goal` 을 그대로 쓴다. 기존 화면과의 관계 · 되돌리기는 [SWITCH_PLAN](./csat-learner/v5/SWITCH_PLAN.md), 정본은 [codebook](./csat-learner/v5/codebook.md)(`v5-canon-1.14`). **교재 은행(S25)**: `GET` · `plan` 응답에 `bank`(칸마다 고를 수 있는 교재 · 이번 주에 할 것) · `POST` `lesson_start` · `lesson_grade` · `lesson_finish`(은행 함수 · 학습자 세션) · 꼭지 화면 `/csat/goal/lesson/[productId]/[lessonId]`(같은 스위치 뒤 · 「이번 주에 할 것」 의 [풀기] 에서만 들어온다). 계측: 기존 `csat_map_viewed` · `csat_map_goal_set` · `csat_dx_attempt_saved` + `csat_goal_basis_chosen` · `_target_set` · `_sheet_saved` · `_plan_saved` · `_plan_kept` · `_check_resolved` · `_short_check_started` · `_short_check_ended` · `_short_check_method`(2026-11-15 · 속성은 숫자 · 불리언 · 닫힌 열거형 — 정오 · 점수 · 등급 · 칸 · 회차 · 낱말 없음). 정본은 `v5-canon-1.14`. 교재 이벤트 `csat_goal_bank_product_added` · `_bank_lesson_started` · `_bank_lesson_finished`(DB 허용 목록은 `20261118131000_funnel_events_csat_goal_bank.sql` — 개발 DB 적용 2026-11-18).

공장 DCP 학습자 연습(2026-10-21, 1D): 화면 `/csat/factory/[deliveryId]`(로그인 · 명시적 납품 UUID만 · 기존 `CsatShell`+`DcpPlayer` · 열 수 없으면 닫힌 이유와 Workspace 복귀만). `GET /api/csat/factory?template=ws.*` — 학습자 세션으로 `factory_dcp_deliveries`, 200 `installed{workspaceId,sources,items,rows[state]}`/`not_installed`, 400, 502. `POST /api/csat/factory/[deliveryId]/attempt` — 같은 Origin(스킴·host·포트 전체, 403)·JSON(415)·512 UTF-8 바이트(413)·본문 정확히 `{choice:1..5, mutationId:uuid}`(그 밖 400), 학습자 세션으로 `factory_dcp_attempt`. 200 `{result{correct,csatAttemptId,answerKey,evidence:false,replayed}}` · 404 · 409 키 재사용 · 410 비유효 납품(닫힌 code) · 503 미설치 · 502 저장 실패(오답 아님). 진입점: Workspace 팝업 `FactoryDcpCard`(r.central_meaning 핵심 TASK · 납품 있을 때만). SQL 미적용이라 현재 공유 DB에서는 `not_installed`. 비로그인 진입은 `?next=`에 검증한 지도 문맥(`from=map`…)을 실어 로그인 뒤 같은 Workspace로 돌아온다. 계측 `csat_factory_dcp_opened/submitted/returned`.

원문 교수 자기 설명(2026-10-21, 2B): `GET /api/csat/factory/[deliveryId]/lesson` — 학습자 세션 `source_lesson_progress`, 200 `{progress{steps[type,deliveryId,state,attempted,reflected]}, model}`(model은 요지 납품에 저장된 풀이가 있을 때만, 그 밖 null) · 404/409/410/502/503. `POST` 같은 경로 — 같은 Origin·JSON·4096 바이트·본문 정확히 `{attemptId, body{step,claim,support,relation,comparison,procedure}, mutationId}` → `source_lesson_reflect`. 200 `{result{reflectionId,attemptId,deliveryId,step,recorded:true,evidence:false,replayed}, feedback{support:sufficient|discussable, claim, note}}` · 409 키 재사용/이미 저장/순서 · 410 비유효 납품 · 502 저장 실패. 화면은 기존 `/csat/factory/[deliveryId]`(교수 자료 원문일 때만 단계 지원·설명 칸). 계측 `csat_source_lesson_reflected`.

공장 연습 자료 요청(2026-10-21, 2F): `POST /api/csat/factory/request` — 로그인 · 같은 Origin(403) · JSON(415) · 1024 UTF-8 바이트(413) · 본문 정확히 `{template}`(사용자·목표·수량·자격·승인 키는 400) · r.central_meaning 핵심 Workspace만(400 `task_not_in_workspace`). 서버가 저장 계획 → `composeV4` → `buildDemand`로 수요를 다시 만들어 학습자 세션 `workspace_demand_record`(지원 안 하는 역할까지 정본 기록) → guided_practice 줄의 기존 주문 또는 결정적 키 `factory_order_open` → 기존 D3 링크를 service SELECT로 읽기만 → 승인된 현재 후보 3활동(같은 원문)을 `receiveForLearner`→`workspace_delivery_record`. 200 `{status:'delivered',first,delivered:3,replayed}` · `waiting_link`(주문 보존) · `waiting_approval` · `not_in_stage` · 409 `plan_required` · 503 `not_installed` · 502 `request_failed`(조회·납품 실패, 같은 요청으로 이어 받음). 전부 no-store. 계측 `csat_factory_dcp_requested{outcome}`. 관리자 승인은 `POST /api/admin/csat/dcp-admission` `{action:'approve', qualification_id, note}`(닫힌 키 · 등록 공장 후보와 자격 결속 확인 뒤 관리자 세션 `content_release_approve` · 200/409/503).

### 관리자 업무 영역 및 호환 경로 (2026-10-19)

- 후속(2026-10-20): `/admin/kice/[typeId]`는 `q/exam/page`와 집합/학년을 유지하고, 문항 상세의 `returnTo`는 허용된 관리자 유형 목록·허용 query만 복원한다. 학습자 상세의 `activityBefore`는 같은 대상의 시도 ID 커서다. 페이지 이동은 진단 tab/view를 유지한다. 새 라우트는 없다.

v2.1은 상위 7개·하위 22개 작업 공간을 적용한다. 89개 페이지의 현재 소속과 한계는 [구현·지원 범위](admin-restructure/v21-delivery.md), [경로 대조](admin-restructure/v21-route-support.json)를 따른다.

- Compose `tab=소스|피드|발견|원장|작성|가공|발행`, CCP `tab=catalog|published|styles|tests|models`, PDCP `tab=source|queue|pd|monitor|tools`를 URL에서 복원한다. CCP의 `published` 화면 이름은 제작본이다. 탭 변경은 다른 query/hash를 보존한다.
- 교재 검수·발행의 `series`와 `band`는 시리즈·카탈로그 단계(`step`)다. 조판 행의 V밴드 키와 다르며 서버 조회는 `series+step`으로 제한한다. 불완전하거나 지원하지 않는 조합은 거부한다.
- 기출 문항에서 근거 검수의 `item`·`exam` 및 기존 집합·학년을 전달하고, 등록 적용은 기존 `/admin/knowledge/product/[id]`의 실제 적용 ID로 연다.

관리자 기존 URL은 유지하며 lib/admin/navigation.ts가 7개 영역의 소속과 내부 내비를 정한다. 새 API/RPC/DB 변경은 없다.
- /admin/library → /admin/curation?view=library: 검색·선택 파라미터 보존.
- /admin/reports / /admin/billing → /admin/settings#reports / #billing: 연결·지원 상태에서 확인.
- /admin/csat/explain → /admin/csat/authoring?view=explanation: 시리즈·단계 등 기존 파라미터 보존. view=items|explanation로 문항·해설 전환.
- 도서: view=library|collect|review, 수집 method, 목록 q/source/level/status/page/selected 복원. 기존 tab은 호환 파싱한다.
- /admin/vocab → /admin/vocab/runs의 기존 redirect는 유지. 새 내부 메뉴의 기본 제작 방식은 /admin/vocab/studio.
- 영어 진단 및 어휘 수준/이력은 학습자 영역, 교재 기출 근거·전략·설계는 연구 영역에 표시한다. URL 재배치나 권한 확대는 없다.


### CSAT 문항의 추가 분석 환경 (2026-10-31)

기출 문항의 추가 학습 환경: `/csat/item/[slug]?view=overview`는 원문·분석·선지 비교·기출 비교를 같은 관계 캔버스에서 탐색하는 「한눈에 분석」이다. 기존 분석과 화면 안에서 왕복하며 기존 정답 공개·보류·강의 경계를 공유한다. `view`는 `overview`만 허용하며 기존 `scene`과 함께 유지한다(2026-10-31).

### CSAT 원문 운영 API (2026-09-18)

`/api/admin/csat/sources` — 관리자/큐레이터 전용, no-store.
GET `summary=1`: 판정별 집계, `queue/q/page`: 30개씩 원문 목록, `id`: 최신 원문·판정·연결·이력.
POST `{ id, action: "revalidate" }`: 원문을 보존하고 한 행의 판정 캐시만 갱신.
`/admin/csat/sources`의 개별 원문 inspector에서 사용한다. 실패/누락 count는 0으로 표시하지 않는다.

> Next.js 14 App Router. 모든 page.tsx · route.ts · layout.tsx 직접 파일 스캔으로 검증. 작성 시점: 2026-06-08.
>
> **카운트**: page.tsx 123 · route.ts 75 · layout.tsx 11 (2026-08-17 실측). 이 밖에 `robots.ts`·`sitemap.ts`·`opengraph-image.tsx` 메타 라우트 3.

---

## 라우트 그룹 구조

<!-- csat-sources-workspace:start -->
`/admin/csat/sources`는 기존 관리자 가드를 유지하는 단일 route다. 검색 상태를 서버에서 초기화하고
브라우저 history로 복원한다. query: `view=sources|eligibility|operations`,
`issue=all|attention|failed|legal|raw|analysis|unjudged|gate`,
`sort=attention|total|recent|name`, `q=<원천 이름 또는 ID>`, `source=<선택한 원천 ID>`.
기본값은 URL에서 생략하며, 알 수 없는 enum은 기본값으로 복원한다. 새 API·동적 상세 route는 추가하지 않았다.
<!-- csat-sources-workspace:end -->
방법론 연구 API `GET /api/admin/methodology`(2026-09-19 추가)는 **2026-09-30 삭제** — 부르는 곳이 없었다(링크 그래프·호출부 회귀). 가져오기 원장 화면 `/admin/methodology` 는 서버 함수 `lib/methodology/server.ts` 의 `readMethodologySnapshot` 으로 직접 읽는다.

| 그룹 | URL | 인증 | 레이아웃 |
|---|---|---|---|
| `(auth)` | `/login` / `/signup` / `/reset-password` / `/verify-email` | 미인증 | 헤더 없음 |
| `(marketing)` | `/about` / `/curriculum` / `/for/*` / `/standards` / `/fit` / `/fit/s/[payload]` / `/join/[code]` / `/pricing` / `/privacy` / `/terms` / `/video` / `/video/[id]` | 공개 | 랜딩 + 지문 진단 + 학급 초대 + 영상 서가(편별 62) |
| `(main)` | `/hub` / `/text/*` / `/wordvault/*` 등 | 인증 필요 | AppHeader(상단 막대 + 메가메뉴 · 알약 5 + Class) + CompassRibbon + SessionFrame |
| `(app)` | `/play/wordblitz` / `/play/pirate-quest` | 인증 | 풀스크린 (셸 메뉴 X · SessionFrame ✓) |
| standalone Play | `/everyen/play` / `/everyen/play/course` / `/everyen/play/complete` | guardian authentication | everyEn Play · child profile · today course and resume |
| `admin/*` | `/admin/*` | admin/curator only | AdminSidebar |
| `dev/*` | `/dev/components` | 개발 | 카탈로그 |
| `dev/tts-probe` | `/dev/tts-probe` | 개발 | **강의 TTS 프로브(Gate 0)** — 강의 재생에 쓰는 어댑터·엔진을 그대로 돌려 음성 목록·경계 이벤트·40초 발화·큐 연속 재생·낭독 속도를 잰다. `?auto=1` 이면 열자마자 돌고 `window.__TTS_PROBE__` 에 남긴다(하네스 `scripts/csat-lecture/tts-probe.mts`) |
| `dev/replica/*` | `/dev/replica/tines-home` · `/dev/replica/tines-app` · `/dev/replica/ours-home` · `/dev/replica/ours-app` | **개발 전용 · 배포 차단** | **실물 우선 전환(DD-62) Stage 2 의 자** — 참조 사이트의 판면을 `docs/design/refs/tines/computed.json` 실측값에서 그대로 재현한 내부 복제다. 제품 화면이 아니고 어떤 화면도 이것을 import 하지 않는다. 가드 2겹: `dev/replica/layout.tsx` 가 프로덕션에서 `notFound()`(`REPLICA_ROUTES=on` 일 때만 열린다) + robots `noindex`. 완료 판정은 `node scripts/design/replica-diff.mjs`(홈 픽셀 차이 ≤2% · 앱 상자 ±8px). `ours-*` 는 같은 렌더러·같은 청사진에 **치환 네 가지만**(색·서체·그림·문구) 얹은 것이라 `--ours` 검사가 띠·상자 자리 어긋남 **0** 을 요구한다 |
| `dev/vocab-practice` | `/dev/vocab-practice` | **개발 전용 · 배포 차단** | **어휘 연습 실행기 격리 화면(v6.2 P-F8d)** — 교재 vocab_choice 유형을 기존 `DcpPlayer` + `DcpUnderlineChoiceItem` 으로 푼다. 합성 문항 · 로컬 채점 · 기록 없음. 프로덕션에서 `notFound()`(`DEV_PRACTICE_ROUTES=on` 일 때만). DB 채점 확장(승인안 A3) 전까지 학습자 화면에 이 유형이 나가지 않는다 |
| `dev/r0-single-mc` | `/dev/r0-single-mc?material=<목록 id>&attempt=<소문자 uuid>` | **개발 전용 · 기본 꺼짐** | **R0 출처 결속 단일 객관식 이음(T-0375/T-0376)** — 프로덕션 `notFound()` · 서버 전용 `R0_SINGLE_MC_DEV=1` 일 때만(관문이 인증 · 저장소보다 먼저). 같은 시도의 자기 상태를 먼저 읽어 stored 는 읽기 전용 최소 결과(제출 0), ready 만 문항(`R0SingleMcTask`). 개인 내용은 `useStoryAuthGuard` 가 same 일 때만. 새 시도 ID 는 「시작」에서만. 현재 자료 HOLD · 자격 UNKNOWN 이라 문항은 열리지 않는다. 메뉴 · 분석 이벤트 없음 · 평가 · 효과 증거 아님 |

이전 `/kids`, `/kids/course`, `/kids/complete`의 GET은 위 정식 주소로 이동한다. 선택한 자녀는 소유권 재확인 후 이어받으며 기존 API·미디어 주소는 호환성을 유지한다. 브랜드 표기는 [BRANDING](./BRANDING.md)를 따른다.

---

## (main) 사용자 앱 라우트

### 코어 진입

| 경로 | 파일 | 비고 |
|---|---|---|
| ~~`/manage`~~ | **삭제 (v06.108)** | 메타 4→2 통합으로 `/dashboard` 회고의 "학습 관리" 섹션(ManageSection)에 흡수. fetchManageOverview 는 dashboard 가 재사용 |
| `/plan` | `(main)/plan/page.tsx` + `components/plan/PlanClient.tsx` | **P1(컴포저+주간보드 2026-06-29)** 주간 보드(담은 자료를 요일 월~일 배치) + 컴포저 2-pane(좌:자료 고르기 4탭·V밴드·표지 / 우:선택 자료 챕터·활동·요일 한 화면). 자료 4종(도서/article/공용단어장/내 글) · study_plan_items(modules/chapters/weekdays). 회고 "학습 계획" 카드로 진입 |
| `/reports` | `(main)/reports/page.tsx` + `components/reports/ReportsClient.tsx` | **P2** 주간 Report Card(daily_activity 집계 + 격려 코멘트) + "이번 주 갱신" |
| `/teacher` | `(main)/teacher/page.tsx` + `components/teacher/TeacherClient.tsx` | **P4.2 L3 B2B** 교사 허브(클래스 개설·초대코드·참여·멤버수, classes/class_members) |
| `/guardian` | `(main)/guardian/page.tsx` + `lib/guardian/view-model.ts` | 보호자 화면 뼈대(4막 N) — 깃발 `GUARDIAN_VIEW_ENABLED` 가 `'true'` 가 아니면 닫힌 상태 「보호자 보기는 아직 열리지 않았어요」 + 다음 걸음(`/dashboard` · `/teacher`, 6막 막다른 길 수정 1ef764c9e). 열리면 본인 세션 RLS 로 연결 확인 · 자녀별 열람 audit_logs. noindex · force-dynamic |
| `/hub` | `(main)/hub/page.tsx` | **플랫폼 메인**(2026-09-22 · 참조 홈 골격, tines-mapping §21) — 히어로(NEW 알약 · 64px 제목 · 첫 알약 = 셸 나침반 「지금」 CTA) → 흐르는 고전 제목 줄 `TitleMarquee`(멈춤 단추) → 제품 액자 `ProductFrame`(오늘의 흐름 레일 `data-today-flow` · KPI · 기억 4색 도넛 · 7일 예보 · 새 고전 표) → 플랫폼 색 탭 5(`ToneTabs`) → 보라 통판(DB 서가 규모) → 읽을거리 → WHY 보라 카드 4 → 흩어진 물건 CTA. 수치·표지는 `lib/learner/hub-portal-query.ts`. 비로그인은 `/login` 으로. async |
| `/hub-lab` | `(main)/hub-lab/page.tsx` | **내부 전용** 진입면 후보 랩 (`?v=a\|b\|c\|d`, `?t=<시각대>`). 어디에도 링크 없음. 실데이터를 렌더하므로 `PROTECTED_PREFIXES` 등록. 설계 근거·비교 점수 보존용 |
| `/dashboard` | `(main)/dashboard/page.tsx` + `layout.tsx` | **메타 "회고"(backward, L7 단독)** — known-word 성장 헤더 · MemoryStatus · WeeklyHeatmap · **학습 관리 3카드(ManageSection: 진단·계획·리포트)** · RecentActivity. /manage 흡수(v06.108) |
| `/settings` | `(main)/settings/page.tsx` | 계정·테마·TTS·알림 |
| `/sitemap` | `(main)/sitemap/page.tsx` | **전체 보기** — 학습자 화면 전체 지도. 목록은 `sidebar-config` 의 `META_ITEMS`·`NAV_GROUPS`·`ASIDE_GROUP`·`FOOTER_ITEMS` 를 그대로 읽는다(사본 금지). WCAG 2.2 §2.4.5 Multiple Ways(AA) 의 두 번째 길 — 계측 2026-09-01 에 학습자 52 측정 중 43 이 내비 외 경로가 없었다. 메타 라우트 `sitemap.ts`(→ `/sitemap.xml`) 와는 다른 라우트다 |

### 학습자 셸 — 구간별 다섯 칸 (2026-12-05 · segment-design ⑤)

상단 막대(`AppHeader`)와 하단 탭(`MobileTabBar`)이 같은 칸을 쓴다 — 정본 `components/layout/sidebar-config.ts` 의 `learnerSlots(band)` · 항목별 보이는 구간 `NavItem.stages`, 배치는 `top-nav-data.ts` 의 `learnerNav(band)`. 구간은 `user_profiles.audience_band`(`lib/learner/shell-band-query.ts`).

- 학교급 이상: 오늘(`/hub`) · 과정 ▾ · 서재 ▾(서가 · 내 책장 · 만화) · 연습 ▾(흐름 번호 ②~⑤ 는 이 패널 안에만) · 기록 ▾(`/dashboard` · 단계 점검 `/diagnostic` · 계획 · 리포트 · 내 지도 `/curriculum`) + 오른쪽 「보호자·교사 ↗」(`/teacher`) · 내 계정 ▾(설정 · 전체 보기).
- 미취학: 오늘 · 소리 놀이(`/play`) · 그림책(`/library/books`) 세 칸.
- 구간 없음: 과정 자리에 「커리큘럼」(`/curriculum` — 공개 지도, 아래 (marketing) 표).
- 둘째 줄은 12칸 사다리 띠(`LadderRibbon` · 이전 `CompassRibbon` 자리): 구간 범위(미취학 V0~V2 · 초등 V1~V6 · 중등 V2~V7 · 고등 V3~V8 · 일반 전 칸) · 내 칸 점 · 「구간 · V칸 · 할 수 있는 것」 한 줄 → `/curriculum`. 진단 전에는 「내 위치 찾기」 → `/diagnostic`.

| 경로 | 파일 | 비고 |
|---|---|---|
| `/play` | `(main)/play/page.tsx` + `components/learner/CourseComing.tsx` | 미취학 과정 「소리 놀이」 — **준비 중** 안내(도착점 한 줄 · 지금 쓸 수 있는 화면 · 다음 구간). 로그인 필요(`/play` 보호 접두사). 아케이드 `/play/<slug>`(`(app)` 그룹)과 다른 라우트 |
| `/phonics` | `(main)/phonics/page.tsx` | 초등 과정 「파닉스」 — 준비 중 안내 |
| `/reading-lab` | `(main)/reading-lab/page.tsx` | 중등 과정 「구문독해」 — 준비 중 안내 |
| `/track` | `(main)/track/page.tsx` | 일반 과정 「목적 트랙」 — 준비 중 안내 |

고등 과정은 기존 Cast(`/csat`)다. 방문자 막대(`SiteHeader`)는 커리큘럼 · [미취학 · 초등 · 중등 · 고등 · 일반](`/for/preschool` · `/for/elementary` · `/for/middle` · `/for/high` · `/for/adult`) · 서재 ▾ · 요금 + 로그인 · 시작하기이고, 1024px 아래에서는 구간 띠만 막대에 남는다(`/curriculum` · `/for/*` · `/standards` 는 아래 (marketing) 표).

### 스크립트 (TextViewer · L1 Acquire / L2 Comprehend)

| 경로 | 파일 | 비고 |
|---|---|---|
| `/text` | `(main)/text/page.tsx` | 허브 — **My Library**. `?view=books\|scripts\|vocab` 로 세 면(Books·Texts·Decks) 직접 진입 (v08.4 · 상단 Read 패널의 「내 라이브러리」 열이 이 주소를 쓴다) |
| `/text/new` | `(main)/text/new/page.tsx` | 입력 — 단일 / 책 (챕터별) 모드 (v06.34) |
| `/text/[id]` | `(main)/text/[id]/page.tsx` + `layout.tsx` | 워크스페이스 (ReadingUniverse + ChapterSidebar) · 원문과 맞는 정적 삽화 · 장/그림 이동을 통합한 플레이어 |
| `/text/[id]/echo` | `(main)/text/[id]/echo/page.tsx` | EchoMatch 따라읽기 (v06.33) |
| `/text/[id]/comic` | `(main)/text/[id]/comic/page.tsx` | Comic Reader (CCP) — 발행 만화 리더, 미발행 EmptyState degrade |

### 라이브러리 (L0 Discover)

| 경로 | 파일 | 비고 |
|---|---|---|
| `/library` | `(main)/library/page.tsx` + `layout.tsx` | redirect → `/library/books` |
| `/library/books` | `(main)/library/books/page.tsx` | 도서 그리드 (BooksExplorer) |
| `/library/books/[bookId]` | `(main)/library/books/[bookId]/page.tsx` | 도서 상세 |
| `/library/stories` | `(main)/library/stories/page.tsx` | **Stories(LCP Story 서가 · S5)** — 작품별 HOOK · 판본(편집 목표) · 로그인하면 내 진도. 공개 · 본문 없음. 원본 Books 표 · `texts` 를 쓰지 않는다([LCP_STORY §12](./LCP_STORY.md)) |
| `/library/stories/[releaseKey]` | `(main)/library/stories/[releaseKey]/page.tsx` + `../actions.ts` | 판본 하나. `?unit=` 없음 = 입구, `?unit=N`(0부터) = 단위 본문(로그인 필요 — `/library` 는 공개 접두사라 loader 가 직접 판정). 렌더는 기록 0 · 위치/완료는 명시적 서버 액션(저장 전 본인 · 읽기 문맥 확인). 읽기 문맥 RPC `story_reader_context`(S5 SQL r3)는 2026-10-25 공유 dev DB 적용 · authenticated 만 — 그 RPC 가 없는 환경은 「준비 중」 |
| `/comics` | `(main)/comics/page.tsx` + `layout.tsx` | **만화 — 레일 밖**(상단 Read 패널의 하단 링크 줄 · 열 밖 · 번호 밖). redirect → `/comics/adapted`. layout 에 ComicsTabs(Book Comics·Vintage Comics) |
| `/comics/adapted` | `(main)/comics/adapted/page.tsx` | **Book Comics(책 만화 · CCP)** — 라이브러리 도서를 만화로. 발행 카탈로그 + 이어서 보기 (ComicsBrowser) |
| `/comics/adapted/[bookId]` | `(main)/comics/adapted/[bookId]/page.tsx` | 만화 상세 — 미등록·비로그인 프리뷰 3컷 + 포맷 선택(ComicFormatChoice) |
| `/comics/restored` | `(main)/comics/restored/page.tsx` | **Vintage Comics(옛 영어 만화책 · PDCP)** — **유형 → 시리즈 2단 서가**. `?series=<key>` 로 시리즈 안 호 목록. 카드마다 콘텐츠 정보 팝업(`ComicInfoDialog`) |
| `/comics/restored/[slug]` | `(main)/comics/restored/[slug]/page.tsx` | 복원 만화 리더 (호 단위 · 세로 스크롤) |
| `/library/vocab` | `(main)/library/vocab/page.tsx` | 공용 단어장 (8 카테고리) |
| `/library/scripts` | `(main)/library/scripts/page.tsx` | redirect → `/library/books` (v06.34) |
| `/library/scripts/[bookId]` | `(main)/library/scripts/[bookId]/page.tsx` | redirect → `/library/books/[bookId]` |
| `/library/textbooks` | `(main)/library/textbooks/page.tsx` | **독해 코너.** 교재 서가 — 7계단 진열 + 3축 필터(학령·수준·유형) + 담기 |
| `/library/textbooks/[series]` | `(main)/library/textbooks/[series]/page.tsx` | **시리즈 코너**(독해·어휘·구문). 화면은 `ShelfScreen` 하나를 공유한다 — 옛 주소는 색인 대상이라 리다이렉트하지 않았다 |
| `/library/textbooks/[series]/[step]` | `(main)/library/textbooks/[series]/[step]/page.tsx` | 교재 한 권 상세 (수록 구성 · 분량 상한 · 담기). **주소에 시리즈가 들어간다**(2026-09-12) — 없던 동안 어휘 5단과 독해 5단이 같은 주소라 어휘·구문이 학습자에게 도달하지 않았다 |
| `/library/textbooks/[series]/[step]/practice` | `(main)/.../practice/page.tsx` | 그 권의 문항 풀기 |
| ~~`/library/textbooks/[step]`~~ | `next.config.mjs` redirects | **308 → `/reading/[step]`.** 파일로 두면 Next 가 부팅을 거부한다(`different slug names for the same dynamic path`) |

### 내 자산

| 경로 | 파일 | 비고 |
|---|---|---|
| `/my` | `(main)/my/page.tsx` | 내 라이브러리 hub |
| `/my/books` | `(main)/my/books/page.tsx` | 내 enrolled 도서 |
| `/my/books/[bookId]` | `(main)/my/books/[bookId]/page.tsx` | resume (1st in-progress chapter) |
| `/my/texts` | `(main)/my/texts/page.tsx` | 내 텍스트 |
| `/my/words` | `(main)/my/words/page.tsx` | 내 단어 |

### 단어장 (WordVault · L3 Encode)

| 경로 | 파일 | 비고 |
|---|---|---|
| `/wordvault` | `(main)/wordvault/page.tsx` | hub v6 (Identity · VLevelMap · **FacetProgress**(면 상태·실데이터) · Portfolio · RecommendedBooks · NextStep · Flow) |
| `/wordvault/browse` | `(main)/wordvault/browse/page.tsx` | 풀스크린 브라우즈 세션 (v06.22) |

### 진단

| 경로 | 파일 | 비고 |
|---|---|---|
| `/diagnostic` | `(main)/diagnostic/page.tsx` | 5 진단 (base / csat / business / academic / comprehensive) |
| `/diagnostic/history` | `(main)/diagnostic/history/page.tsx` | user_level_snapshots audit timeline |

### 학습 모듈 hub + play

| 모듈 | hub | play | 결과 | 비고 |
|---|---|---|---|---|
| **Flashcard** (L4a 재인) | `/flashcard` | `/flashcard/play` | — | SM-2/FSRS · 3D flip |
| **SpellForge** (L4b 시각생성) | `/spellforge` | `/spellforge/play` | — | 타이핑 · IME 분리 |
| **WordBlitz** (L4a 자동화) | `/wordblitz` | `(app)/play/wordblitz` | — | 풀스크린 2D 속사 인지 |
| **PairFlip** (L4a 공간기억) | `/pairflip` | `/pairflip/play` | `/pairflip/results` | 5단계 (8~20장 · 2줄 고정) |
| **ScriptQuiz** (L5 정복) | `/scriptquiz` | `/scriptquiz/play` | — | **v08.6 재설계 — 진입면이 카탈로그가 아니라 "읽은 것의 확인 대기열"**. 이전엔 퀴즈 있는 챕터 129개를 전부 나열(5.57화면)했고 그중 41개는 학습자 미열람이라 **풀면 스포일러**였다. 지금은 `texts.status`(읽음)와 교차해 **읽은 챕터만** 내주고, 다음 한 걸음 하나(읽은 지 가장 오래된 미확인 챕터 · 간격 인출)를 크게 둔다. 데이터 `lib/scriptquiz/queue.ts` · 렌더 `components/game/scriptquiz/ScriptQuizQueue.tsx`. play 는 3-screen 영어 immersion 유지 |
| **Dictation** (L6 완성) | `/dictate` | `/dictate/setup` → `/dictate/session` | `/dictate/results` | CEFR 자동감지 · 단어별 채점 |
| **아케이드 스위트 — Game Lab** (v08.3) | `(main)/arcade` (허브) | `(app)/play/{19종}` | — | 카탈로그 SSoT `lib/game/catalog.tsx` · 브리핑 SSoT `lib/game/brief.ts`. 구역 3(Recall/Synthesis/Inference Bay) + 카드 `(?)` Protocol 다이얼로그. 스코프 3단: `?set=`/`?text=` → 내 due 큐 → 맛보기 |
| **Game Lab 랭킹** (v08.6) | `(main)/arcade/ranking` (`?period=week|month|all`) | — | — | 게임별 리더보드 + 내 랭크. RPC `game_leaderboard` · `game_rank_summary`(SECURITY DEFINER — `scores` RLS 는 자기 행뿐이라 집계 함수 없이는 순위가 불가). **원점수를 게임 사이로 합산하지 않는다**(단위가 다르고 풀 크기에 비례) — 종합은 게임별 백분위 평균. 표시 이름은 결정론적 별칭 기본, 실명은 `user_profiles.leaderboard_visibility` 로 opt-in |
| **Practice — 연습 단일 진입면** (v06.201) | `(main)/practice` | — | — | 사이드바 PRACTICE 5형제(Flashcard·WordBlitz·PairFlip·SpellForge·Game Lab) → 2개로 통폐합. **면(facet)으로 고른다** — `FACETS` 6개 카드 + 가장 무른 면 강조. 도구 = 모듈 4 + Game Lab 게임 17(`lib/learner/practice-map.ts` 가 `GAME_CATALOG.layer` 에서 파생) + 활성 시 `Syntax`. 게임 링크는 `from=/practice` 필수(없으면 종료가 `/arcade` 로 튕김) |
| **DCP 구문 연습** (CTP ⑥) | — | `(main)/practice/dcp` | — | hub 처방 ④ + **`/practice` Use 면**(v06.201 — 그전엔 처방이 유일 진입). order(순서 배열)/insert(위치 삽입) · `grade_dcp_item` 서버 채점 · 오답 error_cause 1-tap |
| **같은 기사 발췌 연습** (R0) | — | `(main)/practice/article/[articleId]` | — | 그 기사를 연 본인 글(`/text/[id]`)의 「다 읽었다면 · 발췌문으로 제목 · 주제 골라 보기」(검수 후보가 있을 때만). `article_practice_items` 정답 없는 조회 → `submit_article_practice` 제출 · 계정/본인 글 문맥 고정 · 실패 사유별 문구 · 복귀 「읽던 글로」 | · **목표 고르기(T-0503 Core 1)**: 첫 답 전 진행 중인 저장 목표 · 「목표 없이」 를 직접 고름(자동 선택 없음) → 고른 경우만 `submit_article_practice_with_goal`(제안) · 미설치/거부는 저장 안 됨 안내 + 다시 고르기(묶지 않은 재전송 없음) · **영수증(Core 2)**: `submit_article_practice_receipted` / `…_with_goal_receipted`(제안 · p_presented = 받은 payload 그대로) · 같은 응답의 `receipt.attemptId === attempt_id` 일 때만 피드백에 「이 답의 기록 보기」 · `Presentation changed` 는 다시 열기 · 목표 없음 + 영수증 함수 없음(PGRST202)만 기존 4인자로
| **지난 안내 연습 기록** (Core 2 · T-0503) | — | `(main)/practice/receipt/[attemptId]` | — | 로그인 필요 · 기사 연습 피드백의 「이 답의 기록 보기」(확인된 영수증만)로 진입. `get_article_practice_receipt(p_attempt_id)`(제안 · 동결 인터페이스 T-0502 `vocaflow.article-practice-receipt/1`)만 읽음 — 채점 · 쓰기 0. 상태 ready(그때 문항 · 고른 답 · 정오 · 그때 돌려준 해설만, 정답 번호는 돌려준 경우만 · 0-based 를 표시에서만 +1) · legacy_summary · withheld · not_found(남의 기록과 구분 없음) · signed_out · invalid · unavailable(전송 오류는 「없음」 아님 + 같은 주소 다시 불러오기, 함수 없음은 준비 중) |

#### 평가원 기출 — 학습자 루프 (`(app)/csat/*` · 보호 라우트 · 2026-09-17 재설계 · 2026-10-10 모든 학습자 화면이 기출분석공간 셸 `CsatShell`(레일 + 상단 바) 안 · `/csat/practice` → `/csat/practice/claim-support` redirect · `/csat/dissect` 풀스크린 해제)

**2026-09-23 — 라우트 셋 제한을 걷었다.** 브리프 A1(「학습자 라우트 셋뿐」)은 학습자가 열 수 있는
문항을 **12개**로 묶어 두고 있었다(오늘의 해부가 요구하는 손질된 메타데이터를 가진 것만). 실제 자료는
**802문항 전부 공개 분석 · 792문항 강의 · 666문항 지문 지도**다. 그래서 문항마다 제 주소를 준다 —
`/csat/item/[slug]`. 훈련(`/csat/drill`)·오버레이(`/csat/overlay`)는 그대로 걷힌 채다(처분표
[csat-learner/gate0-routes.md](./csat-learner/gate0-routes.md)). 관리자 검수 사본 `/admin/kice/item/[slug]` 도 그대로 둔다.

**서버는 문항 원문을 싣지 않는다.** 지문·선지는 학습자가 받은 문제지 PDF 에서 **브라우저가** 뽑아
큰 글자로 다시 흘려 넣는다(reflow · `lib/csat/reflow`). 서버로 가는 것은 SHA-256 64자뿐이고,
기기에는 추출 글과 해시만 남는다(원본 바이트는 버린다). 경계 회귀: `lib/csat/__tests__/copyright-boundary.integration.test.ts`.

| 라우트 | 파일 | 설명 |
|---|---|---|
| `/csat` | `(app)/csat/page.tsx` + `home/HomeLanding.tsx` · `home/CsatRail.tsx` · (옛 주소) `SpaceScreen.tsx` | **내 학습 지도 — 지도 중심 홈**(v3 M1 · 2026-10-13 · [M1_PLAN](./csat-learner/v3/M1_PLAN.md)). 상시 메뉴 두 개(내 학습 지도 · 기출 탐구). 첫 제안 하나(`pickHomeSuggestion`: 지도 오류 → 탐구 복귀 `?from=item&item=<slug>` → 진행 중 세트 · 오늘 복습 → 지도에서 하던 일: 확인 중 과제 · 계획량에 못 미친 저장 계획(`mapProgressOf` · M1 후속) → 지도 초점: 목표 · 확인 필요 · 기록 없음 · 기록만 → 준비 중) · 지도 활동 복귀 `?task=<과제>&ws=ws.<묶음>&step=<단계>`(형식만 검증 · `lib/csat/map-return.ts` — 그 학습 묶음 · 단계 시트를 다시 열고 과제 칸 표시. 지도의 확인 · 활동 문항 링크가 `from=map` 과 함께 싣고 문항의 「학습 지도로」 가 돌려준다) · 핵심 학습 지도(`MapScreen` core · 기록/상세 base `/csat/diagnosis`) · 내 자료(이어서·복습 · 내 기록 · 내 진단 · 내 공식 · 연습) · 기출 탐구 입구. 로그인 필요(protected-routes). 옛 주소 `?need=<start\|killer\|trap\|evidence\|recent>` · `?tab=trap` · `?view=continue` 는 옛 화면(SpaceScreen) 그대로 · 무효 need 는 지도 홈 |
| `/csat/patterns` | `(app)/csat/patterns/page.tsx` + `components/csat/diagnosis/WrongPatternsView.tsx` | **내 오답 패턴**(B6 · 2026-11-22 · 서버 env `CSAT_ANALYSIS_V2=1` 일 때만 — 꺼지면 `/csat/diagnosis` 로). 유형별 오답 수 · 정답 근거 문장을 못 짚은 비율 · 같은 계열 오답 재선택(계열 자료 없으면 「자료 준비 중」) · 한 줄 해석 · 「이 패턴의 문항 다시 보기」. 계산 `lib/csat/patterns/wrong-patterns.ts`. 진입 이벤트 `csat_dx_viewed{screen:patterns}`. 로그인 필요 |
| `/csat/item/[slug]` | `(app)/csat/item/[slug]/page.tsx` + `AnalysisTheater.tsx` | **출제 사고**(옛 이름 「해설 극장」→「출제 분석」→「사고 역추적」 · 2026-09-25 개명) — 왼쪽 열 = 기출문제 원본(학습자가 놓은 PDF 의 기기 추출본 · 개발 서버는 로컬 PDF 자동), 가운데 탭(분석 · 진행 · 같은 유형) + 두 판(지문 지도 `PassageMap` | 분석 블록: 재는 것 · 의도 · 정답 근거 · 오답마다 · 절차 · 어휘), 하단 도크 = 강의 차례(12~14칸). 효과음 4종(큐 경계) · 배속 3단 · 「전부 펼쳐 읽기」. 강의가 없는 문항은 상영 없이 블록만. 2026-10-08: 채택된 학습 원리 적용이 있는 문항만 아래에 「이 문항에서 확인할 읽기 원리」(`PrinciplePanel` · `#principle`). 2026-10-12(v3 M1): 분석 판을 일곱 장면(평가 과제 · 원문 이해 · 문항 성립 · 설계 재구성 · 기출 비교 · 조건부 원리 · 내 설명)으로 — 쿼리 scene=task·meaning·judgment·design·compare·principle·explain 와 judgmentView=answer·options. 옛 값 essence→task · structure→meaning · answer→judgment · distractor→judgment(options)는 별칭으로 받아 replace 로 정규화, 무효값은 task · 자유 이동 · 잠금 없음 · check=1 의 「해설 보기」는 들어온 장면을 유지. 2026-10-12(v3 M4): `from=map`(지도 확인 링크 check=1 에서 넘어올 때 붙음) → 상단 「학습 지도로」(`/csat/diagnosis`) · 기출 비교 장면은 검수된 v3 쌍(`compare-v3-data.json`, 상대는 상대 유형 공개 목록으로 확인) 뒤에 legacy 「검수 전 1차 비교」 · 내 설명 장면에 원리 노트 |
| `/csat/item/[slug]` | `(app)/csat/item/[slug]/page.tsx` + `AnalysisTheater.tsx` | **출제 사고**(옛 이름 「해설 극장」→「출제 분석」→「사고 역추적」 · 2026-09-25 개명) — 왼쪽 열 = 기출문제 원본(학습자가 놓은 PDF 의 기기 추출본 · 개발 서버는 로컬 PDF 자동), 가운데 탭(분석 · 진행 · 같은 유형) + 두 판(지문 지도 `PassageMap` | 분석 블록: 재는 것 · 의도 · 정답 근거 · 오답마다 · 절차 · 어휘), 하단 도크 = 강의 차례(12~14칸). 효과음 4종(큐 경계) · 배속 3단 · 「전부 펼쳐 읽기」. 강의가 없는 문항은 상영 없이 블록만 |
| `/csat/practice/claim-support` | `(app)/csat/practice/[slug]/page.tsx` + `ClaimPractice.tsx` | **주장과 근거 연습**(2026-10-08 이식, [PRACTICE_PORT](./csat-learner/PRACTICE_PORT.md)). 문장 막대(지문 글자 없음) → 주장 → 근거 0–3 → (주석 문항) 관계 → 선지 · 확신 → 판정. 학습자는 적용이 active 인 주석 문항만 보고, 없으면 404. 관리자 `?preview=1` 은 골격 115문항 후보까지 보며 기록은 synthetic. 제출은 `POST /api/csat/practice/attempt` · 판단 **전** 해설 열람은 `POST /api/csat/practice/view`(시도 아님 · 세션 viewed_first 공개 + 열람 시각 · 별도 mutation) · 판정 뒤 「1 · 3 · 7일 뒤 다시 보기」는 `POST /api/csat/practice/review`(한국 달력 날짜 · 응답은 서버 확정 날짜 · 세션 finished + review_at · 학습 지도가 날짜에 「다시 보기」 → 문항 확인 과제로 재평가 · E11). 진입: `/csat/item/[slug]` 확인 과제(주장과 근거) 아래 「같은 원리를 다른 기출로 연습하기」 · 화면 위 「내 복습」(끝나지 않은 예약 · 예약일 도래 · 지금 다시 풀기) · `?focus=claim|support|relation` — 학습 지도가 넘긴 막힌 부분에 맞춰 방법 · 강조 단계 · 피드백을 바꾼다(find-policy.v3 · `lib/knowledge/practice-focus.ts`) |
| `/csat/listening` | `(app)/csat/listening/page.tsx` + `components/csat/listening/ListeningTracer.tsx` | **듣기 근거 추적**(I5·I8, 2026-10-24). 로컬 픽스처(2023 수능 7번 이유 소거 · 10번 표 거르기) — 후보 → 발화 짚기 → 지움/남김 확정 → 제출. 노출 단계 L0–L5 는 `lib/csat/listening/exposure.ts`, 첫 렌더 props 는 항상 정답을 지운 픽스처(`redactForClient`), 제출 뒤 서버 액션 `revealListeningAnalysis`(`actions.ts`)가 Reveal Gate(`examRevealDecision`)를 다시 판정해 open 일 때만 분석을 준다 — 그 전엔 L4·L5·근거 역할이 닫힌다. 원음 없음 · 선지 층 BLOCKED_EVIDENCE · 10번 표 행은 테스트용 합성 자료 · 「서버·DB 연동 미검증」. `?item=2023-L07|2023-L10` · 상태는 sessionStorage |
| `/csat/learn/[id]` | `(app)/csat/learn/[id]/page.tsx` + `components/csat/authored/AuthoredRunner.tsx` | **받은 자료 풀기**(FINAL 2026-10-18). 학습 지도 Workspace 「받은 자료」에서 받은 자체 창작 글(`authored:<id>`)만 열린다(미리보기 없음). 원문 문장을 보여 주고 중심 문장 → 근거 → 관계 → 한 줄 요지를 고른다. 교수 역할은 출제 원리 단계, 안내 연습은 단서(열면 viewed_first). 제출 `POST /api/csat/authored/[id]/attempt`(DB Gold 채점 · G2 기록 · 납품 결속), 목록 `GET /api/csat/authored?task=`, 공급 요청 `POST /api/csat/authored/supply`(서버 수요 재계산). 창작 공급 SQL 미적용이면 「준비 중」 |
| `POST /api/csat/item/[slug]/structure` | `app/api/csat/item/[slug]/structure/route.ts` + `components/csat/theater/StructurePredict.tsx` | **기출분석 ⑤ 글 전체 구조 예측**(FINAL 2026-10-18). 해설 극장 원문 이해 장면에서 문장 번호마다 역할 · 구조 패턴을 먼저 고르면 서버가 검수된 passage_design(허용 대안 포함)과 대조하고 도식을 연다. Reveal Gate fail-closed · 기록 task_key `design-structure`(지도 근거 키 밖). 한계: 도식 데이터는 화면 props 에 이미 있다 |
| `/csat/dissect` | `(app)/csat/dissect/page.tsx` + `SessionRunner.tsx` · `ItemScreen.tsx` | 정답 선공개 · 예측 3수 후 분석 인라인 · 설계도 · 공식 저장/3일 뒤 재확인 · 두 문항 대조 후 전이. `?set=<슬러그,…>`와 `?formula=<태그>` 검증 |
| `/csat/formulas` | `(app)/csat/formulas/page.tsx` + `ProgressView.tsx` | 기기에 모은 공식 · 최근 30예측 적중률 · 계열 커버리지(3B 수치 줄) · 유형별 공식 → 그 공식으로 해부 · 출처 문항 → 해설 극장 |
| `/csat/criteria` | `(app)/csat/criteria/page.tsx` + `CriteriaScreen.tsx` | 「내 기준」 모아 보기(B3) — 해설 극장에서 담은 기준(내 말로 고쳐 쓴 글 우선)을 유형별로 · 각 기준에서 출처 문항 `/csat/item/<slug>` 으로 되돌아가기 · 빈 상태 안내 |
| `/csat/space` | `(app)/csat/space/page.tsx` | 옛 주소 — `/csat` 으로 redirect |
| `/csat/browse` | `(app)/csat/browse/page.tsx` + `CsatWorkspace.tsx` · `lib/csat/browse-url.ts` | **기출 탐구**(v3 M1 — 상시 메뉴). 유형 · 회차 · 학년도 · 학년 편집은 도구줄 「기출 찾기」 팝업(`ItemFinderDialog`, 「서가에 적용」 에서만 주소 변경 · 도구줄엔 요약 칩) — 주소 계약 동일(2026-10-13). 목적 조건(킬러 유형 `?purpose=killer` · 근거 문장 `?status=map` · 최근 기출 `?from=<학년도>` · 처음 시작 → `/csat/dissect` · 오답 설계 표 → `/csat?tab=trap`) · 회차 · 유형 · 출처 `?kind=` · 학년 `?grade=` · 학년도 `?year=` · 상태 · 검색어 `?q=`. 조건은 주소에 replaceState 로 동기화. 번호 칩 → `/csat/item/[slug]?ret=<서가 주소>`(문항의 「뒤로」 가 같은 조건으로 · `browseReturn` 이 서가 경로만 받음). 옛 `?type=` · `?exam=` 주소 그대로 |
| `/csat/record` | `(app)/csat/record/page.tsx` + `home/RecordScreen.tsx` | **내 기록** — 덮은 넓이(본 유형 x/26 · 연 문항 · 만난 오답 계열 · 공식) · 최근 14일 학습한 날 · 다음 복습 · 내 공식. 정답률 · 랭킹 없음(brief A2) |

#### 기출 분석 뷰 (관리자 · `admin/kice/*` · 2026-09-17 학습자 `/csat` 에서 이전)

| 라우트 | 파일 | 설명 |
|---|---|---|
| `/admin/kice` | `admin/kice/page.tsx` (+ `layout.tsx` 여백만) | 옛 학습자 허브 — 오답 분포 지도(`TrapAtlas`) + 유형 카드 26 + 지형·사정권·계획 링크. 화면도움말 `kice` |
| `/admin/kice/[typeId]` | `admin/kice/[typeId]/page.tsx` | 유형 하나 — 절차·되풀이 함정·실패 모드. 첫 절차가 학습자 세션 ③ 「한 줄」의 재료다 |
| `/admin/kice/item/[slug]` | `admin/kice/item/[slug]/page.tsx` | 문항 한 개 해설 전문 + 강의 재생. **강의 검수 하네스(`gate2-play.mts` · e2e 46)가 쓰는 자리** |
| `/admin/kice/map` · `/predict` · `/plan` | `admin/kice/{map,predict,plan}/page.tsx` | 출제 지형(히트맵) · 사정권 · 한 회차 주파 계획 |

#### 아케이드 19종 (`(app)/play/<slug>`)

`source` = 학습자에게 보이는 1차 분류축 — "이 게임이 내 단어를 쓰는가".

| source | 게임 | 비고 |
|---|---|---|
| **mine** (8) | `cascade` · `ghost-race` · `word-economy` · `wordfall-cadence` · `letter-forge` · `wordsmith-vigil` · `morphmerge` · `wordblitz` | 스코프 없으면 사용자 due 큐로 플레이 → FSRS 갱신. 단어 부족 시 맛보기 폴백(라벨 명시) |
| **bank** (11) | `daily-blitz` · `connections` · `glyph-tongue` · `word-customs` · `morpheme-rules` · `silent-rule` · `lexicon-hands` · `lexicon-detective` · `lexicon-estate` · `word-orrery` · `pirate-quest` | 내장 큐레이션 뱅크(`minWords=0`) — 사용자 단어 미사용 |

`wordblitz` · `pirate-quest` 는 독립 3D(three.js) 페이지로 `GamePlayScaffold` 미사용. `pirate-quest` 는 베타(학습 기록 미연동).

---

## (auth) 인증 라우트 (4)

| 경로 | 비고 |
|---|---|
| `/login` | 로그인 |
| `/signup` | 회원가입 |
| `/reset-password` | 비밀번호 재설정 |
| `/verify-email` | 이메일 인증 |

---

## 루트 · 개발 (2)

| 경로 | 비고 |
|---|---|
| **`/`** | **랜딩** (`app/page.tsx`, 서버 컴포넌트) — 검색·공유의 정문. sitemap priority 1.0. 1차 CTA 는 가입이 아니라 `/fit`. 지어낸 지표 금지 · 수치는 `lib/marketing/trust-signals.ts` 가 DB 에서 읽는다. 2026-08-26 이전 이 자리는 개발용 화면 인덱스였다. 공유 카드 `app/opengraph-image.tsx`(모눈 무대 + 주묵 각인, edge — 2026-09-19 이미지 체계 DD-36) |
| `/dev` | 화면 인덱스 + 진행 현황 (구 `/`). robots 가 막는다 — ⚠️ `'/dev/'` 만으로는 `/dev` 자체가 안 막히므로 목록에 둘 다 있다 |

---

## (marketing) 공개 페이지

| 경로 | 비고 |
|---|---|
| `/about` | 소개 |
| **`/curriculum`** | **공개 커리큘럼 지도**(2026-12-05 · segment-design ⑥-1) — 아래에서 위로 12칸 사다리(`capability_name_ko`) + 구간 겹침 띠 다섯. 칸을 누르면 단계 카드(`curriculum_rungs` · 기본/영어유치원 경로 · 시험 요구선 · `curriculum_supply()` 실측 · 샘플 도서 하나). 준비 상태는 문턱과 실측으로 자동 계산, RPC 실패 시 「집계 준비 중」. 로그인하면 내 칸·지나온 칸. 로더 `lib/curriculum/load.ts`(어드민 공용) · 계측 `curriculum_viewed` · `curriculum_rung_opened` |
| **`/for/preschool` · `/for/elementary` · `/for/middle` · `/for/high` · `/for/adult`** | **구간 페이지**(⑥-2) — 정지 장면(영상 준비 중) → 흔히 닿는 칸 → 작은 지도 → 과정 스텝 → 이 구간 서가의 실제 책(발행 도서 · 읽히는 칸) → 다음 구간 → 시작하기. 과정 화면은 고등만(`/csat` Cast). 본체 `components/curriculum/BandPage.tsx` · 계측 `curriculum_band_clicked` |
| **`/standards`** | **기준과 실측**(⑥-3) — 칸별 사전 낱말 수(정의 누적 vs 사전 실측 누적)·분류 상태, 시험 요구선 표(`kr_exam_line`), 잠정(V0~V5 경로)과 실측의 구분, 하지 않는 것 |
| **`/fit`** | **지문 난이도 진단** — 로그인 없이 학년별 어휘 커버리지 곡선. 가입 전 가치 노출(교사 채널 CAC 0). 분석은 `/api/fit`(서버 메모리 맵 + IP 레이트리밋) · 입력 지문 미저장 · 학습자 표면 아님(F5 분모 제외) · 색인 대상. **교육과정 기본 어휘 축**(`curriculum_bands` RPC, 익명) + **인쇄 학습지**(A4 목록·빈칸, `document.body` portal — 결과 화면 안에 두면 빈 장이 딸려 나온다) |
| `/api/fit/trial` | **고정 예시 체험 기록 · 명시 동의 계정 연결**(T-0359, 기본 꺼짐) — POST `op` record·abandon(익명) · prepare·claim·decline(세션 getUser) · GET 소유자 연결 결과. `__Host-` HttpOnly 회전 체인 쿠키 · 해시만 저장 · 서버 관문 `FIT_TRIAL_LINK_ENABLED`·화면 관문 `NEXT_PUBLIC_FIT_TRIAL_LINK` 꺼지면 404. DB `fit_trial_*` 는 제안 SQL만(미적용) · 계약 `docs/r0/anon-account/CONTRACT.md` |
| **`/fit/s/[payload]`** | **공유받은 결과** — 결과가 URL 에 통째로 담긴다(서버 저장 0). `opengraph-image.tsx` 가 학년별 곡선을 그린 미리보기 PNG 생성(edge 런타임). `noindex` + canonical→`/fit`. ⚠️ 쿼리(`?r=`)가 아니라 **경로 세그먼트**인 이유: `opengraph-image` 는 `searchParams` 를 못 받는다 |
| **`/join/[code]`** | **학급 초대 링크** — 교사가 복사하는 것이 코드가 아니라 이 주소다. 그전에는 맨 코드 6자였고, 받은 학생은 ①주소 찾기 ②가입 ③`클래스` 화면 찾기 ④붙여넣기 넷을 스스로 해야 했다(③은 도달할 이유가 없는 화면). 익명에게 학급 이름·인원을 **가입 전에** 보여준다(`peek_class_by_code`). 참여는 버튼 한 번 — 공개 GET 이 가입을 일으키면 링크 미리보기·prefetch 만으로 들어간다. `noindex, nofollow`(초대는 받은 사람의 것) · sitemap 제외 |
| `/pricing` | 요금 |
| **`/video/[id]`** | **편별 페이지 62개** — **이게 PR 체계의 핵심이다.** 영상 안의 말은 픽셀이라 기계가 못 읽는다. 여기에 **자막 전문을 서버 렌더 HTML** 로 깔고(I6) `VideoObject` 구조화 데이터를 낸다 → 「빈칸 추론이 뭐죠」 같은 검색이 닿는다. 전사는 버킷의 .vtt 가 아니라 **manifest 에 실어 둔 것**을 쓴다(크롤러는 왕복을 안 기다린다). sitemap 실측 **영상 면 1 → 63** |
| **`/video`** | **영상 서가** — 구성요소마다 한 편(`packages/video-factory` 가 찍는다). 공개인 이유는 첫 독자가 학습자가 아니라 **교사**라서다(허용 CAC ₩400 · 교사→학급 경로). 발행 전에는 목록 대신 `/fit` 로 가는 **다음 한 걸음**을 보여 준다(D5) — 빈 화면을 두지 않는다. 계측 `video_started` · `video_completed` |
| `/privacy` | 개인정보 |
| `/terms` | 약관 |

---

## admin/* 관리자 콘솔

> 2026-10-01 재설계: 학습자 진단은 **`/csat/diagnosis`** 한 화면(탭 `?tab=overview|types|traps|wrong|records`, 팝업 `?modal=new` · `?record=<id>`, 강조 `?focus=<id>`). `/start` · `/test` · `/history` · `/admin/csat/diagnosis/pool` 삭제, `/attempts/new` 는 팝업으로 넘김. API `DELETE /api/csat/diagnosis/sessions?id=` · `/api/admin/csat/diagnosis/sessions?userId=&id=` 추가, `profile` · `test` · `habit` 삭제.
> 2026-10-02 정리·추가: 학습자 진단 탭은 **개요 · 시험 기록 · 학습 지도**(`?tab=overview|records|map`). 유형 · 오답 함정 · 틀린 문항은 시험 기록 안 보조 전환(`?tab=records&view=list|types|traps|wrong`, 예전 `?tab=types|traps|wrong` 는 같은 보기로 이어짐). **`?tab=map` = 학습 지도**(학습자 화면에만 — Admin 학습자 보기 없음) — 2026-10-03부터 첫 화면은 핵심 지도 요약(V/S/R/E/L + X), **`?tab=map&view=full` = 전체 지도**(영역 · 학습 라인 상세). API `PUT /api/csat/diagnosis/map/goal`(본문 `{target:0~100}`) · `POST /api/csat/diagnosis/map/goal/final-assessment`(최신 목표 버전의 최종 평가 응시일 1회 결속 · 멱등 clientKey · 409 goal_changed/final_assessment_conflict · 503 미설치) · `GET|POST /api/csat/diagnosis/map/plan`(학습 묶음 계획 버전 조회 · 확정/조정/되돌리기 — 기대 버전 불일치 409, 가용량은 서버 재계산) · `POST|DELETE /api/csat/diagnosis/map/tasks/[id]`(과제 완료 체크 · 멱등, 본인만).
> 2026-10-10 추가(rev4.0 2차): `?tab=map` 첫 화면 아래 읽기 전용 섹션 「목표까지 필요한 학습」 — **`?tab=map&asof=YYYY-MM-DD`** 는 그날 끝(KST) 기준으로 다시 분석(기준 뒤 시행 · 입력 기록 제외, 「정확한 재현 아님」 표시). 형식이 틀리거나 미래 날짜면 무시하고 지금 분석. 새 API 없음.
> 2026-10-01 추가: **`/admin/csat/diagnosis`** 영어 진단 — `/exams` · `/exams/[examId]`(태깅) · `/pool` · `/learners` · `/learners/[id]`(대리 입력) · `/settings`. 학습자 쪽은 `/csat/diagnosis` · `/start` · `/attempts/new` · `/test` · `/history`, API `/api/csat/diagnosis/{sessions,test,profile,habit}` · `/api/admin/csat/diagnosis/sessions`.

> 2026-09-24 추가: **`/admin/video/requests/[id]`** — 영상 요청 상세(기획 · 설계 · 검토 · 적용 · 평가). `/admin/video` 에 「요청」 탭(맨 앞, 기본 탭).
> 2026-09-13 추가: **`/admin/video`** — 영상 공장(VFP) 콘솔. 탭 3(현황·구성요소·내보내기).
> 실행 버튼이 없는 유일한 파이프라인 콘솔이다(렌더가 서버에서 돌 수 없어 명령을 건넨다).
> 새 테이블 없음 — manifest · `storage.objects` · `funnel_events` 로 답한다.
> 상세 [ADMIN_CONSOLE.md](./ADMIN_CONSOLE.md) · [VIDEO_FACTORY.md](./VIDEO_FACTORY.md)

### 메타 / 운영

| 경로 | 파일 | 비고 |
|---|---|---|
| `/admin` | `admin/page.tsx` + `layout.tsx` | KPI 4 + 섹션 + 활동 피드 |
| `/admin/users` | stub | 사용자 관리 |
| `/admin/curriculum` | `admin/curriculum/page.tsx` | **커리큘럼 영역**(2026-12-05 · ⑦-1, 작업 홈 바로 뒤) — 공급 지도: 12칸 × 자산 발행/후보(`curriculum_supply()`) · 준비 상태 · 구간 필터 `?band=` |
| `/admin/curriculum/rungs` | `admin/curriculum/rungs/page.tsx` | 단계 정의 — `curriculum_rungs` + `vocaflow_levels` 새 열, 조회 전용(편집은 승인 SQL) |
| `/admin/curriculum/age-band` | `admin/curriculum/age-band/page.tsx` | 연령 적합성 판정 대기열 — `age_band IS NULL`, 탭 `?asset=book\|article\|word_set\|comic`, 열 없으면 「컬럼 적용 대기」 |
| `/admin/curriculum/public` | `admin/curriculum/public/page.tsx` | 공개 화면 미리보기 — 대문·지도·구간 다섯·기준 링크 + 지도 사다리 |
| `/admin/analytics` | stub | 플랫폼 분석 |
| `/admin/topic-corpus` | `admin/topic-corpus/page.tsx` + `TopicCorpusClient.tsx` | TCP — 주제 코퍼스 적재·드레인·승격 (원문 미저장, 어휘 통계만) |
| `/admin/csat/sources` (2026-09-06 `/admin/textbook/sources` 에서 이전 — 메뉴는 교재 공장 안인데 URL 만 다른 파이프라인이었다) | `admin/csat/sources/page.tsx` + `SourceEligibilityClient.tsx` | **원문 적격 — 교재에 실을 수 있는 원문인가.** 일곱 축(법적·게재 안전·게시 게이트·학령 분석·내용 판정·지문 규격·어휘) 판정 결과를 등급 6종으로 낸다. 축마다 **자의 출처**를 함께 보여 「왜 이 원문을 골랐나」에 답한다. 실시간 집계가 아니라 스캔 스냅샷(`source-eligibility-snapshot.json`) — 잰 시각을 항상 함께 낸다 |
| `/admin/csat` | `admin/csat/page.tsx` + `components/admin/factory/FactoryMap.tsx` | **교재 공장 — 공장 지도**(2026-09-24). 쉬운 말 여덟 걸음 + 「지금 가장 먼저 할 일」 카드 + 낸 뒤 살피기 고리 + 기준을 세우는 곳. 숫자·상태는 `loadFactoryLine()` 과 판정 스냅샷. 단계 화면마다 `StepHeader` 머리띠 |
| `/admin/csat/help` | `admin/csat/help/page.tsx` (정본 `lib/csat/factory-glossary.ts`) | 교재 공장 **용어집** — 툴팁과 같은 한 곳에서 읽는다. 「예전 말」 칸이 코드의 말을 잇는다 |
| `/admin/csat/details` | `admin/csat/details/page.tsx` + `FactoryLineClient.tsx` + `FactoryLineDiagram.tsx` (+ `layout.tsx` 제목만) | **숫자로 자세히 — 운영자용 공정 현황판**(2026-09-24 에 `/admin/csat` 에서 내려옴). 시중 제작 공정 8칸(기출 원천·기획·설계·소재·집필·해설·검수·조판)을 **라인 도식 하나**로 그린다 — 상태는 색+모양+글자, 병목 뒤 연결선은 점선. **한 번에 한 칸만** 펼쳐 실측 눈금·게이트·**복사 가능한 다음 명령**을 낸다(기본 = 병목). 조작 버튼은 없다(생성은 Claude Code 드레인) |
| `/admin/csat/new` | `admin/csat/new/page.tsx` + `OrderWizard.tsx` (모델 `lib/csat/order-model.ts` · 실측 `lib/csat/order-view.ts`) | **새 교재 만들기 — 한 권을 발주까지 네 걸음.** 공정 8칸이 「공장 전체가 어떤가」를 말한다면 여기는 **이 한 권**만 말한다. ① 시리즈·권 고르기 → ② 그 권이 쓰는 유형마다 재고·해설·**근거**(평가원 유형별 기출/분석/리포트, 없으면 「평가원 대응 없음 — 시중 교재 코퍼스 79종」) → ③ 브랜드·표지·학령·단원·문항 규격 → ④ 관문 4(문항→배합→해설→근거) 중 **처음 막힌 하나**의 채우기 명령, 전부 통과면 **인자가 다 채워진 조판 명령 한 줄**. 조작 버튼 없음 |
| `/admin/csat/new/fast` | `admin/csat/new/fast/page.tsx` + `FastWorksheet.tsx` (판정 `lib/csat/map/v62/factory-bridge/fast-worksheet.ts` · API `POST /api/admin/csat/fast-worksheet`) | **빠른 학습지(FAST)** — 1B 제작 팩 묶음 하나를 열어 순서·발문·선지 편집 → 검수 요청 내려받기 → 신규 세션 AI 검수 가져오기 → sandbox 미리보기 → 학생용 문제지·교사용 해설지·manifest 내려받기. 범위: 지도 연습 × 중심 의미 팩 전체(수량 고정). DB 쓰기 없음 · 로컬 검수 초안(FQ·출시 아님). `/admin/csat/new` 에서 링크 |
| `/admin/csat/catalog` | `admin/csat/catalog/page.tsx` + `SeriesShelf.tsx` | **카탈로그 — 「어떤 시리즈를 파나」.** 행이 시리즈, 열이 학령이고 **한 칸이 한 권**(60문항). 2026-09-06 에 (유형 × 학령) 42칸 격자에서 바꿨다 — 시장이 파는 단위가 시리즈라서다(코퍼스 실측 22개). 행마다 조판기가 실제로 찍는 표지를 건다. 안 만드는 셋(기출·내신·개인 맞춤)은 칸이 아니라 이유로 |
| `/admin/csat/evidence` | `admin/csat/evidence/page.tsx` + `EvidenceConsole.tsx` · `EvidenceInspector.tsx` · `EvidenceMatrix.tsx` | 기출 운영: 운영 현황 → 작업 큐 → 문항 탐색·검토 패널. 실제 학습 후보 판정과 원천 결함을 구분하고 영향·우선순위·조치·재검증 연결. URL `view/status/issue/stage/q/sort/page/item/matrix`와 기존 8축·`row/col/m` 유지. 같은 축 교차 셀은 `cellAxis/cellRow/cellCol`로 AND 조건 보존. 전체 MD/JSON과 선택 대상 작업 묶음 내보내기 |
| `GET /api/admin/csat/evidence` | `api/admin/csat/evidence/route.ts` · `lib/csat/evidence-operations-loader.ts` | 관리자 전용 읽기 재검증. 캐시를 재사용하지 않고 최신 DB·현재 배포된 앵커·메타데이터를 대조한다. 부분 조회 실패나 문항 범위 불일치는 503·판정 보류. DB 쓰기·작업 실행 없음 |
| `/admin/csat/strategy` | `admin/csat/strategy/page.tsx` + `MarketClient.tsx` | 공정 ② 기획. 시중 7축 우위 지수를 **출판사별로** 낸다 — 판정은 합본 평균이 아니라 구속점. 「증거가 막는다/좁힐 수 있다」로 갈라 배치를 돌릴 곳인지 자료를 구할 곳인지 말한다. 창고/권 두 모드 |
| `/admin/csat/blueprint` | `admin/csat/blueprint/page.tsx` + `BlueprintClient.tsx` | 공정 ③ 설계. **이원목적분류표** — 학령 7단 × 수준(V-Level) × 유형 재고 매트릭스 + 계단별 근거 + 단계 게이트 임계 9. 초등 3종은 「함수」로 표시(DB 에 없음 ≠ 재고 0) |
| `/admin/csat/sourcing` | `admin/csat/sourcing/page.tsx` + `SourceClient.tsx` | 공정 ④ 소재. 단계 밴드(S1~S5) × 수준별 지문 재고 · 라이선스 등급 · **화면 전용 제외 실재고**. 게이트는 있는데 지문 0편인 밴드를 지목 |
| `/admin/csat/authoring` | `admin/csat/authoring/page.tsx` + `AuthorClient.tsx` | 공정 ⑤ 집필. 유형 25 × 수준 9 재고 전량(225칸 · 24개씩 물결 조회 · 실측 7.2초). **사다리 밖 재고**(어느 권에도 안 실리는 문항) 지목 — 실측 392,566/655,092(60%) |
| `/admin/csat/explain` (2026-09-23 신설 · DD-72) | `admin/csat/explain/page.tsx` + `ExplainClient.tsx` (실측 `factory-line-views.loadExplainView`) | 공정 ⑥ 해설. 유형 × 수준 **해설 보유**를 칸으로 본다 — 합계는 99.46%(실측 2026-09-23)로 거의 다 찬 것처럼 보이지만 구멍 4,719건 중 3,800 이 어휘 유형 하나에 몰려 있다. **합계는 「거의 다 됐다」, 칸은 「유형 하나 돌리면 끝난다」**이고 할 일이 다르다. 값은 `textbook_shelf_inventory_mv`(30분 갱신 · 집계 시각을 함께 낸다). 그 전까지 이 칸은 메뉴에 있었지만 `href` 가 부모를 가리키는 **갈 곳 없는 항목**이었다 |
| `/admin/csat/review` | `admin/csat/review/page.tsx` + `ReviewClient.tsx` (실측 `lib/csat/review-defects.ts`) | 공정 ⑦ 검수. 층 4개(L1 기계 게이트 · L2 3인 페르소나 · L3 교차 대조 χ² · L4 시중 대조)가 **각자 무엇을 보는지**와 함께. 2026-09-23 부터 `csat_item_reviews` 를 **직접 읽어** 밴드 × 판정 매트릭스와 **막힌 문항 개별 판정**을 낸다(그 전에는 조판 시각에 얼린 요약만 봐서 revise 501 · fail 159 가 어느 화면에도 없었다). 조판 시각의 권별 기록은 접어 둔다 — 어느 쪽이 현재인지 읽히게 |
| `/admin/csat/press` | `admin/csat/press/page.tsx` + `PressClient.tsx` (판정 `@vocaflow/library-pipeline/textbook-press-gate`) | 공정 ⑧ 조판·발행. 조판된 계단 / 사다리 · 옛 규격 권 · 해설 안 붙은 문항 · 문항 없는 원글. 수치는 **조판기가 찍은 그 값**(다시 계산하지 않는다). 2026-09-23 부터 **「학습자에게 닿는가」** 표를 낸다 — 권마다 발행 판정(`colophon.publish`) · 목차 스냅샷 유무 · 막는 이유 · 매대 주소. 화면이 **조판 산출물은 학습자 경로에 없다**는 사실을 명시한다(매대는 재고에서 그려진다) |
| `/admin/db` | `admin/db/page.tsx` + `CollectButtons.tsx` + `FindingActions.tsx` | DB 헬스 — 6축 스냅샷(db_health_metrics) + 판정 결과(db_health_findings). **조치 SQL 은 보여 주기만 하고 실행 경로가 없다** |
| `/admin/quality` | `admin/quality/page.tsx` | 품질 지표 대시보드 (quality_metrics nightly, read-only) |
| `/admin/quality/gates` | `admin/quality/gates/page.tsx` + `GateCheckClient.tsx` | 콘텐츠 품질 게이트 — 파이프라인 정확성 결정론 불변식 red/green (`run_content_quality_gates`) + 콘텐츠별 게시전 체크 |
| `/admin/quality/judge` | `admin/quality/judge/page.tsx` + `JudgeClient.tsx` | 추출 품질 blind 판정 하네스 (Q3/Q5 골든 라벨 — `get_judgment_sample`/`save_extraction_judgment`) |
| `/admin/reports` | stub | 신고/문의 (실 데이터 뱃지 — `reports.status='open'` count) |
| `/admin/billing` | stub | 결제 |
| `/admin/settings` | stub | 시스템 설정 |

### LCP — 도서 큐레이션

| 경로 | 파일 | 비고 |
|---|---|---|
| `/admin/curation` | `admin/curation/page.tsx` + `AdminCurationClient.tsx` | 8탭 (Sources · BulkFetch · Seed · ID 4종 · MyLibrary) |
| `/admin/curation/preview/[bookId]` | `admin/curation/preview/[bookId]/page.tsx` + `AdminReviewClient.tsx` | 도서 본문 검수 + LibriVox·단어장 검수. `returnTo`는 허용된 도서 목록 조건만 전달하며 화면 복귀·작업 성공 시 같은 목록으로 이동 |
| `/admin/library` | `admin/library/page.tsx` | 콘텐츠 관리 (예정) |
| `/admin/articles` | `admin/articles/page.tsx` | ACP Pipeline (짧은 글) — Curated 탭에서 제목/검수 클릭 → 검수 페이지 |
| `/admin/articles/preview/[id]` | `admin/articles/preview/[id]/page.tsx` + `AdminArticleReviewClient.tsx` | 글 본문 검수 (정독 + CEFR/단어 분석 + 게시/보관/처리) — LCP 책 검수 미러 |
| `/admin/pending-words` | `admin/pending-words/page.tsx` | 미바인딩 단어 검수 (v06.34 신규) |

### VCB — 공용 단어장 빌드

| 경로 | 파일 | 비고 |
|---|---|---|
| `/admin/vocab` | `admin/vocab/page.tsx` + `layout.tsx` | VCB 메인 (→ runs redirect) |
| `/admin/vocab/studio` | `admin/vocab/studio/page.tsx` | **단어장 Studio** — blueprint 30종 조립·채점·발행 (보강 없는 경로) |
| `/admin/vocab/curate/[run_id]` | curate hub | |
| `/admin/vocab/runs` | runs 목록 | |
| `/admin/vocab/runs/new` | 신규 run | |
| `/admin/vocab/runs/[id]` | run 상세 | |
| `/admin/vocab/runs/[id]/seed` | seed 입력 | |
| `/admin/vocab/runs/[id]/seed/preview` | seed 검증 | |
| `/admin/vocab/sources` | sources 목록 | |
| `/admin/vocab/sources/new` | 신규 source | |
| `/admin/vocabulary` | 단어장 마스터 (legacy stub) | |

### VRL — 어휘 분류·진단

| 경로 | 파일 | 비고 |
|---|---|---|
| `/admin/vrl` | `admin/vrl/page.tsx` | **어휘 레벨** — VRL 파이프라인이 만든 사전 데이터의 품질(9차원 × 4책임 + KPI 4 + V-Level 12 진행). ⚠️ 2026-09-06 이름 정정: h1 이 「Dictionary DB Health」/「사전DB 종합 모니터링 v3」 **둘**이었는데, 메뉴에는 `/admin/db` 가 「DB 헬스」로 따로 있어 두 화면이 같은 이름을 주장했다. h1 하나(「어휘 레벨」)로 줄이고 히어로는 h2 로 내렸다 |
| `/admin/vrl/taxonomy` | `admin/vrl/taxonomy/page.tsx` | Levels(12) / Tracks(6) / Domains(8) / Skills(5) read-only 4 tab |
| `/admin/vrl/concerns` | stub | data_integrity_concerns cleanup |
| `/admin/vrl/diagnostic` | stub | 진단 시드/문제 편집 |
| `/admin/vrl/users` | stub | user_profiles.current_v_level 분포 |
| `/admin/vrl/snapshots` | stub | snapshots audit chain |
| `/admin/vrl/automation` | `admin/vrl/automation/page.tsx` | pg_cron + V-Level 분포 + 진단 활용도 (v06.34) |
| `/admin/comic` | `admin/comic/page.tsx` + `AdminComicClient.tsx` | CCP — Catalog(큐 적재·작업순서) / Published(QC 게이트 발행) / 테스트(실험) |
| `/admin/comic/[bookId]` | `admin/comic/[bookId]/page.tsx` + `ComicReviewClient.tsx` | 검수 — 단계 stepper + QC + 컷 전수(썸네일) + 게시/보관/삭제/보완 |
| `/admin/comic/[bookId]/drain` | `admin/comic/[bookId]/drain/page.tsx` + `DrainConsole.tsx` | 드레인 관측 — 실행/진행/자기발전/평가이력/컷상태/발행차단 사유 |
| `/admin/pd-comics` | `admin/pd-comics/page.tsx` + `AdminPdComicsClient.tsx` | **PDCP 운영 콘솔** (CCP와 별도) — 소스·대량 적재 / 큐·드레인 / 도구. 어댑터 능력표 · 테스트 모드(앞 N장) · dry-run · 라이브 로그 · 실패 재시도 |

### 학습 원리 — 본질·원리·방법론·공부법·근거 (2026-09-28)

정본 [methodology/SYSTEM.md](./methodology/SYSTEM.md). 전부 `requireAdmin` · 읽기는 `lib/knowledge/server.ts`(service role, 오류를 빈 목록으로 삼키지 않음).

| 경로 | 파일 | 비고 |
|---|---|---|
| `/admin/knowledge` | `admin/knowledge/page.tsx` | A 원리 운영실(vNext 2026-10-08) — 순환 단계 현황 · 병목 · 우선 처리 큐 · 열린 공백 · 기출 원천 등급 |
| `/admin/knowledge/map` | `…/map/page.tsx` | B 역량 · 원리 지도 — 종류별 열 관계 지도 · 노드 판(`?node=slug` · `?skill=`) · 영역 × 층 격자(옛 원리 지도) |
| `/admin/knowledge/lab` | `…/lab/page.tsx` | C 탐구 · 근거 연구소 — 탐구 질문 목록 · 새 질문 |
| `/admin/knowledge/lab/[slug]` | `…/lab/[slug]/page.tsx` | 탐구 질문 상세 — 결론 후보 · 지지 · 반례 · 불확실 비교 · 잇기 · 결론(Server Actions `admin/knowledge/vnext-actions.ts`) |
| `/admin/knowledge/lab/research` | `…/lab/research/page.tsx` | 연구 서지(설계 · 대상 · L2 맥락 · DOI) |
| `/admin/knowledge/design` | `…/design/page.tsx` | D 학습 설계 · 검증 — 적용 초안 · 검증 계획(사전 · 사후 · 지연 · 전이 · 비교 · 최소 표본) · 방법이 기대는 기제 |
| `/admin/knowledge/product` | `…/product/page.tsx` | E 제품 적용 · 품질 — 적용 상태별 · 학습 결과 · 근거 변경 영향 · 켜기 · 중단 · 롤백 |
| `/admin/knowledge/signals` | `admin/knowledge/signals/page.tsx` | 성과 검토 신호(트랙 E · 2026-10-08) — 적용별 적격 첫 시도(DB 뷰 `learning_first_attempts`)로 검토 필요 · 표본 부족(insufficient_evidence) · 결과 상충 · 데이터 품질. 읽기 전용(`lib/knowledge/effect-signals*.ts`) · 「제품 적용 · 품질」 탭 |
| `/admin/knowledge/lab/compare` | `admin/knowledge/lab/compare/page.tsx` | 원리 근거 비교(작업 4 · 2026-10-10) — 본질 · 원리마다 근거를 종류별로 따로(연구 · 전문가 주장 · 현장 주장 · 기출 관찰 · 분석자 추론) · 적용 조건 · 반대 설명 · 다음 연구 업무 + 8 영역 × 층 지도. 읽기 전용(`lib/knowledge/research-compare*.ts`) · 「탐구 · 근거 연구소」 탭 |
| `/admin/knowledge/product/[id]` | `…/product/[id]/page.tsx` | 적용 사슬 추적(Phase 3) — 끊긴 곳 · 탐구 질문 → 근거(연구 근거 유무) → 기제 → 방법 → 과제 → 적용 → 실제 수행 → 효과 검증 |
| `/admin/knowledge/principles` | `…/principles/page.tsx` | L1 본질 · L2 원리 목록 |
| `/admin/knowledge/methods` | `…/methods/page.tsx` | L3 방법론 · L4 공부법 목록 (조건 칩) |
| `/admin/knowledge/review` | `…/review/page.tsx` | 추출됨·검토 중 항목 |
| `/admin/knowledge/sources` | `…/sources/page.tsx` | 출처 종류 · 항목에 연결된 근거 수 |
| `/admin/knowledge/sources/csat` | `…/sources/csat/page.tsx` | 기출 원천 — 문항·서지·근거 링크·등급 (지문 원문 없음) |
| `/admin/knowledge/experts` | `…/experts/page.tsx` | 가져오기 원장 최신 스냅샷의 전문가·채널 |
| `/admin/knowledge/gaps` | `…/gaps/page.tsx` | 공백 — 원인 · 다음 행동 · 영향 수 |
| `/admin/knowledge/item/[slug]` | `…/item/[slug]/page.tsx` | 항목 상세 — 위/아래 층 연결 · 근거(출처 확인도 · 연구 수준 · 적용 적합성) · 검토 기록 + 상태 변경·연결·근거 추가 · 종류 · 연구 근거 · 근거 축(Server Actions `actions.ts` · `vnext-actions.ts`) |
| `/admin/methodology` | `admin/methodology/page.tsx` | 가져오기 원장(Codex 2026-09-19 워크벤치) — 메뉴상 「근거 · 출처」 하위 |

---

## API Routes (31)

### `/api/search` (1 · 2026-09-21)

| Route | 설명 |
|---|---|
| `GET /api/search?q=` | 공개 화면 전역 검색(`SiteHeader` 검색 모달 · Ctrl/⌘+K). 묶음: 화면(`nav-data`) · 도서(`library_books` 발행본 제목·저자) · 단어(`shared_dictionary` 표제어 앞부분 — **RLS 상 로그인한 사람만**, 익명이면 빈 묶음) · 영상(카탈로그). 요청자 세션으로 조회(권한 우회 0) · 검색어 60자 · PostgREST 필터 문법 글자 제거(`lib/search/global.ts`) · 묶음 실패는 `partial` 로 알린다 · `private, max-age=30` |

### `/api/echo/*` (1 · 2026-11-11)

| 경로 | 파일 | 설명 |
|---|---|---|
| `POST /api/echo/session-close` | `api/echo/session-close/route.ts` | EchoMatch 세션 마감 beacon 수신구(`@auth learner` · 쿠키 세션 · RLS 아래 본인 열린 세션만 update). 떠나는 길의 `navigator.sendBeacon` 이 `{ sessionId, patch }` 를 보낸다 — Supabase REST 직접 keepalive PATCH 는 CORS 사전요청 때문에 문서 해제 시 도착하지 않았다(2026-11-11 J06 실측). 어떤 경우에도 204. |

### `/api/auth/*` (1)

| 경로 | 파일 |
|---|---|
| `POST /api/auth/callback` | `api/auth/callback/route.ts` (Supabase OAuth) |

### `/api/csat/*` (5 · 2026-09-17 개편 · 2026-10-08 문항 확인 과제)

`/api/csat/overlay`(좌표 + 분석 한 벌)는 오버레이 화면과 함께 걷었다 — 좌표와 분석을 **따로** 준다.
분석이 답보다 먼저 브라우저에 오면 「먼저 푼다」가 코드로 안 지켜지기 때문이다(docs/csat-learner/DECISIONS.md D9).

| 라우트 | 설명 |
|---|---|
| `POST /api/csat/paper` | 본문에 **SHA-256 64자만** 받아 회차를 찾고 **문항 번호 좌표만**(쪽·단·x·y) 돌려준다 — 글자도 분석도 없다. 모르는 해시면 `known:false`(오류 아님 — 브라우저가 그 자리에서 번호를 찾는다). POST 인 이유: 해시가 URL 에 남으면 「어느 회차를 열었는지」가 따라다닌다. 로그인 문턱(401) |
| `GET /api/csat/dev-paper?exam=` | **개발 서버 전용**(`NODE_ENV=development` · 프로덕션은 무조건 404). 이 PC 의 로컬 기출 문제지 PDF 바이트를 돌려준다 — 브라우저가 학습자가 놓은 파일과 **같은 길**로 기기 안에서 뽑는다. 폴더 `CSAT_LOCAL_PAPER_DIRS`(`;` 구분), 끄기 `CSAT_LOCAL_PAPERS=off`. 로그인 문턱(401) |
| `GET · POST · DELETE /api/csat/session/record` | 본인 기출 세션 풀이 기록. GET = 최근 1,000건 · POST `{ attempts }` = 새 풀이 올리기(모양 검사 · 최대 200 · 겹치면 무시) 후 **복습 큐를 서버가 다시 계산**(`sync.ts#replayReviews`) · DELETE = 내 기록 지우기(게이트 하네스·초기화). 쓰기는 RLS(본인 행) · 로그인 문턱(401) |
| `POST /api/csat/session/reveal` | 본문 `{ item: '<슬러그>' }` → 정답 · 근거 설명(≤3문장) · 오답별 한 줄 · 함정 · 「한 줄」 · 골격(문장 길이열 + 인용) · 강의 길이. **기존 풀이 클라이언트 호환 API다. 새 해부 화면에서는 호출하지 않는다.** 고른 답은 받지 않는다(기록은 기기에). 로그인 문턱(401) · 슬러그 모양 검사 |
| `POST /api/csat/item/[slug]/reveal` | 해설 극장에서 정답 · 근거를 공개한 순간을 서버 학습 세션에 남긴다(시도 아님 · activity theater · help · explanation_viewed_at · 같은 기기 세션 = 같은 서버 세션 · 재전송 duplicate). 같은 문항의 Practice 판단은 이 기록이 있으면 독립 수행으로 세지 않는다. |
| `POST /api/csat/item/[slug]/probe` | 오답 뒤 「놓친 곳 따라가 보기」(S6 · S7). 본문 `{ action(mini · retry · finish), analysisVersion, sessionId, answerMutation(틀린 판단의 제출 번호), probeId?, choice?, sec? }`. 인증(401) → 보류(423) → 판본 결속(409) → 본인의 틀린 처음 판단인가(404 · 409) → mini: 서버 채점 · `cause-probe` 기록 뒤 그 미니 문항의 정답 번호만 / retry: 단계는 서버가 세고 `cause-retry` 기록 뒤 다음 단서 하나만 / finish: 노출 원장 커밋 뒤 정답 · 해설(판단 제출의 꼬리와 같은 응답). 이미 정답을 받은 문항의 mini · retry 는 409. 모든 응답 no-store. `POST …/answer` 는 「가능」 문항의 오답에 정답 자료 대신 `probe`(정답 없는 투영)를 돌려준다. |
| `POST /api/csat/item/[slug]/judgment` | 판단 장면 정답 지연 조회 (b). 본문 `{ analysisVersion, clientExposureId(uuid), source(judgment_scene · lecture_full · lecture_continue) }`. 인증(401) → 보류(423) → 분석 판본 결속(409) → service_role `learning_exposure_record(answer_direct)` **커밋 성공 뒤에만** 정답 · 정답 근거 · 오답 소거 · 이해 확인 · 비교 선지 번호 · v3 선지 판정 · 설계 주장/한계 · 발문 조건 · 오답 설계 · 원리를 돌려준다(`lib/csat/lecture/answer-split.ts` 의 공개 응답). 기록 실패 503 · 본문에 정답 없음 · 모든 응답 no-store. 문항 페이지 `/csat/item/[slug]` 의 첫 HTML · RSC 에는 이 자료가 없다. |
| `POST /api/csat/item/[slug]/task` | 문항 확인 과제 응답(Phase 3 · 2026-10-08 · 과제 종류는 `lib/knowledge/item-tasks.ts` — 주장과 근거 · 이어 주는 단서). 본문 `{ response, sec, clientSessionId, clientMutationId, answeredAt, helpLevel }`(주장과 근거: `{ claim, support[], relation }` · 단서: `{ picks, order }`) → `{ grade, attempts, outcome, binding }`. `binding` = 이 학습자에게 납품된 자료였을 때 학습자 세션으로 `workspace_delivery_attempt_record` 결속 결과(`not_installed` · `no_delivery` · `bound` · `error` — 실패해도 기록은 남는다 · 2026-10-18 R5 §6). 서버가 채택 사슬 · 적용 active · 주석 서명을 확인하고 주석으로 채점해 G2 계약(`learning_attempt_submit` — 세션 공개 + 시도 원자 기록 · 요청 멱등)으로 쓴다(service_role · userId 는 세션). 거부 400 은 `{ error, code }` — `no_task`(주석 없음) · `not_live`(적용이 켜져 있지 않음) · `invalid_input`(답 형식) · 로그인 문턱(401). [vertical/claim-support](./methodology/vertical/claim-support.md) · [vertical/cohesion-link](./methodology/vertical/cohesion-link.md) |
| `GET /api/csat/lecture?item=<슬러그>` | 문항 해설 **강의 대본**(큐 목록). 해설 화면의 서버 렌더에는 길이(초)만 싣고, 학습자가 재생을 누른 뒤 여기서 받는다 — 대본이 화면 HTML 에 남지 않게. 로그인 문턱(401) · 슬러그 모양 검사(값이 파일 이름으로 흘러간다) · 커밋된 `lib/csat/lecture-data/*.json` 을 읽는다(DB 0) |
| `GET /api/csat/item-finder` · `?verify=<문항 id>` | **기출 찾기 팝업** 목록(회차 · 번호 · 유형 · 배점 · 강의/지도 유무 — allowlist) · 「탐구 열기」 직전 재검증(`open`·`held`·`missing`·`error`). 로그인 문턱(401) · 목록은 학습자 클라이언트로 `csat_items_public`(서가 로더 `loadBrowseCatalog`), 보류는 요청마다 `loadRevealScope` · `itemRevealDecision`(판정 실패 503 `gate` — 빈 집합 아님) · 목록 실패 503 `list` · private, no-store(오류 포함) · 학습 기록을 쓰지 않는다. 본체 `lib/csat/item-finder-server.ts` |

### `/api/srs/*` (1)

| 라우트 | 설명 |
|---|---|
| `POST /api/srs/flush` | 세션을 **떠나는 순간**의 SRS 평가 전송 창구 — `navigator.sendBeacon` / `fetch(keepalive)` 가 server action 을 못 쓰므로 같은 로직(`lib/srs/flush-actions.ts`)에 낸 문. 응답을 아무도 보지 않으므로 이중 적용은 서버의 `(vocabulary_id, attempted_at)` 멱등 가드가 막는다. 인증은 쿠키(server action 본체가 확인). 본문 `{ items: FlushItem[] }` · 상한 500 · 세션 클라이언트(RLS). 호출처는 `hooks/useSrsFlushOnLeave.ts` 하나 |

### `/api/vocab/*` (1)

| 라우트 | 설명 |
|---|---|
| `GET /api/vocab/[setId]/spread` | **단어장 지면** — 조판기(`@vocaflow/library-pipeline/vocab-typeset`)가 만든 지면을 상세 시트에 내려 준다. 재료(뜻 갈래·예문 짝·파생형·노트)가 `shared_dictionary` 에 있는데 **anon 은 그 표를 한 행도 못 읽어**(RLS) 브라우저에서 join 할 수 없다 — 서버가 읽어 **조판 결과만** 내려 준다. 응답은 앞 2일치 지면 + 전체를 센 학습계획·누적복습·색인 규모(표제어 상한 1,200). 발행 세트만 · 읽기 전용 |

### `/api/wordvault/*` (1)

| 경로 | 비고 |
|---|---|
| `GET /api/wordvault/facets` | 내 단어의 면 분포 + 가장 뒤처진 면. **세션 클라이언트(RLS 적용) · 비로그인 401**. 서버가 접어서 카운트만 내려보낸다 — 인출 이력 전량을 브라우저에 싣지 않기 위해서다 |

### `/api/lcp/*` LCP Worker (4)

| 경로 | 비고 |
|---|---|
| `POST /api/lcp/process` | pg_cron worker target — X-LCP-Token + msg_id |
| `POST /api/lcp/dev-process` | dev 환경 admin 트리거 — book_id 단권 |

### `/api/pdcp/*` (10) — 퍼블릭도메인 만화 파이프라인 (전부 admin 게이트)

| 라우트 | 설명 |
|---|---|
| `GET/POST /api/pdcp/bulk-ingest` | **원본 전체 소스 GET** — 컬렉션 전량을 검색 응답만으로 훑어 유형·시리즈 분류까지 적재. GET=계획(DB 쓰기 0) · POST=실행. 재실행 멱등. enqueue(상한 50건)와 달리 969건을 IA 요청 11회로 넣는다 |
| `GET/POST /api/pdcp/pd-check` | **PD 근거 확인** — GET=시리즈별 확인 대상 + 갱신 확인 창(발행 27~28년 뒤) + 조회처. POST=**시리즈 단위** 근거 기록(갱신은 호가 아니라 간행물 단위로 등록됨). `no-renewal`·`explicit-license` 는 **근거 URL 없이 저장 거부** |
| `GET /api/pdcp/sources` | 어댑터 능력표 (`scripts/comic/pd/sources` 를 동적 import — 앱에 복제하지 않음) |
| `POST /api/pdcp/search` | 소스별 검색 + 필터(컬렉션·연도·정렬·페이지) + **PD 위험도 랭킹** + 기적재 표시. bulk 미지원 어댑터는 400 |
| `POST /api/pdcp/enqueue` | 대량 적재 → `status='queued'`. `pages` 로 테스트 모드(앞 N장) |
| `POST /api/pdcp/drain` | **dev 전용**(prod 403). 호출 1회 = 호 1개의 다음 단계 1개. `dryRun` 지원 |
| `POST /api/pdcp/retry` | 실패 표시(`last_error`)만 삭제 — 단계 보존, 멈춘 지점부터 재개 |
| `GET /api/pdcp/queue` | 큐 라이브 조회 (드레인 루프가 단계마다 재조회) |
| `GET /api/pdcp/doctor` | 외부 도구 점검 (ffmpeg · tesseract · 소스 접근) |
| `DELETE/PATCH /api/pdcp/issue` | 호 삭제(발행분 거부 · `purge=1` 시 작업 디렉터리 동반 삭제) / 단계 되돌리기 |
| `GET/POST /api/pdcp/assist` | **브라우저 보조 취득** — 방문 대상 사이트 목록 / 실제 크롬 창 세션 시작(dev 전용). 자동 수집이 금지·불가한 소스를 사람이 운전 |
| `POST /api/lcp/dev-validate` | dev 검증 |

### `/api/comics/*` (1) — 학습자 공개 (인증 불필요 · 카탈로그 공개 정책)

| 라우트 | 설명 |
|---|---|
| `GET /api/comics/pd/[slug]/info` | 콘텐츠 정보 팝업 데이터 — `select_pd_comic_info` 래핑. 발행본만 노출(RPC 게이트). 서가 카드마다 미리 싣지 않고 **팝업 열 때** 1건만 (5분 캐시) |

### `/api/acp/*` ACP Worker (2)

| 경로 | 비고 |
|---|---|
| `POST /api/acp/dev-process` | article 단권 처리 |
| `POST /api/acp/enqueue` | article 큐 등록 |

### `/api/admin/library/*` (15)

| 경로 | 비고 |
|---|---|
| `GET /api/admin/library/curation-jobs?kind=voice\|quiz\|review` | 관리자·큐레이터 세션/RLS로 기존 큐 상태 조회. 캐시 없음. 화면 초기 조회·8초 폴링에 Server Action을 사용하지 않아 상세 선택과 경합하는 화면 재갱신 방지 |
| `GET /api/admin/library/story?kind=slots\|bundle&edition_version_id=` | Story 목록·번들 조회 전용. 실제 쿠키 사용자·active admin/curator 및 기존 Story RPC 권한 검사, 캐시 없음·DEV 우회 없음. `bundle`은 판 UUID 필수. 초기 조회와 파일 패널 URL 변경을 Server Action 대기열에서 분리 |
| `POST /api/admin/library/preview-storyweaver` | StoryWeaver 사전 검사 |
| `POST /api/admin/library/enrich-seed-batch` | seed 후보 보강 |
| `POST /api/admin/library/force-publish-book` | 관리자 수동 발행 |
| `POST /api/admin/library/fetch-seed-batch` | BulkFetch — 9 소스에서 N권 batch fetch |
| `POST /api/admin/library/preview-gutenberg` | Gutenberg ID 사전 검사 |
| `POST /api/admin/library/preview-openstax` | OpenStax 사전 검사 |
| `POST /api/admin/library/preview-wikisource` | Wikisource 사전 검사 |
| `POST /api/admin/library/preview-wikibooks` | Wikibooks 사전 검사 |
| `POST /api/admin/library/preview-librivox` | LibriVox 사전 검사 |
| `POST /api/admin/library/illustration-style` | 두 삽화 판본이 연결된 도서의 독서 화면 표시 판본 저장 |
| `POST /api/admin/library/save-librivox-audio` | LibriVox 보이스 매핑 저장 (chapter_parts / flat / 자동 폴백) |
| `POST /api/admin/library/convert-to-se` | Standard Ebooks 변환 |
| `POST /api/admin/library/delete-seed-catalog` | seed catalog 정리 |
| `POST /api/admin/library/backfill-covers` | cover_image_url backfill |

### `/api/admin/csat/*` (3)

2026-10-31 추가: `/admin/csat/learning-map` — 교육체계·학습 구성·개정/적용·운영 확인. `GET /api/admin/csat/learning-map`은 admin/curator 조회(선택 `?release=<uuid>` 과거판), `POST`는 active admin만 개정 생성·저장·검수·적용·복귀. 같은 출처·저장 revision·기준 적용판을 확인한다. 일반 학습자 접근은 401/403이다.

학습자 `/csat/map-plan`과 `GET|POST /api/csat/learning-map/plan` — 본인만 자료 계획 조회·저장. 현재 공개판의 자료 구성은 서버가 결정하며 계획에 적용판을 결속한다. `/csat/diagnosis?tab=map&map_legacy=1`은 기존 평가·저장 계획을 잇는 호환 경로다. 과거 기준 `asof`는 기존 재분석 계약을 유지한다. 새 경로의 학습자 근거·정답 공개 및 자료 권리 검사는 기존 실행 화면에서 유지한다.

| 경로 | 비고 |
|---|---|
| `GET /api/admin/csat/items` | 문항 감사 802행 — 검수 통과와 별개로 여섯 칸(정답 근거·근거 인용·오답 배제·절차·어휘·시간)이 찼는지 판정한다. `?item=<id>` 는 그 문항의 분석 전문. 평가원 지문·선지 원문은 조회 컬럼에 없다 |
| `GET /api/admin/csat/guide` | 기출 분석 → **학습 가이드 원천 자료**. `?format=json`(기본, 콘솔 탭이 읽는다) · `?format=md`(교재 집필용) · `&download=1`(파일로). 화면과 파일이 **같은 조회**에서 나온다. 평가원 지문 원문은 조회 컬럼에서 이미 빠져 있다 |
| `POST /api/admin/csat/j07-human-decision` | **J07 사람 결정 기록**(2026-11-12) — 화면 `/admin/csat/j07-human-decision`(requireAdmin). 본문 정확히 `{confirm:true}`(아니면 400) · 같은 Origin(403) · JSON(415) · 256바이트(413). requireAdminApi 뒤 개발 검수/AI 계정 거부(403 `not_human_account`: env `J07_HUMAN_DENY_UIDS`·`J07_HUMAN_DENY_EMAILS` 목록, 이메일 `/story-dev\|lcp-story/i`, 이메일 없음). 팩 SHA `b16b1451…` 불일치 409 · 미등록 409. **관리자 쿠키 세션**으로 `content_human_decision_record` 를 `j07-c-bundle.ts` stageCalls('human') 인자(rights 8 + gold 6 · `human-reviewed`) 그대로 호출, 기록된 결정(철회 안 됨)은 건너뜀. 200 per-decision `results` · 실패 시 502 `partial`(이후 미시도). service_role 없음 · no-store |

### `/api/admin/articles/*` (21)

> 실측 2026-08-21 (`find apps/web/src/app/api/admin/articles -name route.ts`).
> 이전 판은 **4개만 적고 있었고 그중 `arxiv-feed` 는 플랫폼에서 삭제된 소스**였다.

**소스 GET 피드 (15)** — 소스별 후보 목록. `?feed=<id>` 로 피드 선택.

| 경로 | 소스 | 라이선스 | register |
|---|---|---|---|
| `GET …/voa-feed` | VOA Learning English (13피드) | PD | news · expository · narrative |
| `GET …/nasa-feed` | NASA (3피드) | PD | expository |
| `GET …/nih-feed` | NIH (3피드 — 실측 전부 수확 0) | PD | expository |
| `GET …/usgs-feed` | USGS | PD | expository |
| `GET …/noaa-feed` | NOAA Climate.gov | PD | expository |
| `GET …/factbook-feed` | CIA World Factbook | PD | reference |
| `GET …/futurity-feed` | **Futurity (2026-08-21 신설)** | CC BY 4.0 | expository |
| `GET …/plos-feed` | PLOS — `?feed=recent|essay` | CC BY 4.0 | expository · **argumentative** |
| `GET …/elife-feed` | eLife digest | CC BY | expository |
| `GET …/owid-feed` | Our World in Data | CC BY | argumentative |
| `GET …/wikipedia-feed` | English Wikipedia FA/GA | CC BY-SA | expository |
| `GET …/simple_wikipedia-feed` | Simple English Wikipedia | CC BY-SA | expository |
| `GET …/wikivoyage-feed` | Wikivoyage | CC BY-SA | reference |
| `GET …/wikinews-feed` | Wikinews (소스 비활성 — 실측 0건) | CC BY | news |
| `GET …/the_conversation-feed` | The Conversation | **CC BY-ND → `display_only`** | argumentative |

⚠️ `the_conversation` 은 ND 라 본문을 변형할 수 없어 **문항이 0개** 나온다.
수집은 되지만 교재에는 못 실린다 — 자세한 것은 [LIBRARY_PIPELINE.md](./LIBRARY_PIPELINE.md).

**운영 (6)**

| 경로 | 비고 |
|---|---|
| `POST …/seed` · `GET …/seed-list` | seed_catalog 적재·조회 |
| `POST …/bulk-requeue` | 선택분 큐 재투입 |
| `POST …/force-publish` | 검수 건너뛰고 발행 |
| `POST …/revert` | 발행 되돌리기 |
| `POST …/delete` | 삭제 (+ seed unlock) |

---

## Layout 파일 (11)

| 파일 | scope |
|---|---|
| `app/layout.tsx` | Root — fonts + Toast Provider |
| `app/(auth)/layout.tsx` | 헤더 없음 |
| `app/(marketing)/layout.tsx` | 랜딩 |
| `app/(main)/layout.tsx` | AppHeader(상단 메뉴) + CompassRibbon + ModuleBanner + SessionFrame 자동 주입 |
| `app/(main)/dashboard/layout.tsx` | metadata server layout (page.tsx 가 'use client') |
| `app/(main)/library/layout.tsx` | LibraryTabs(목록 정본 `lib/library/tabs.ts` — Books · Dispatches · Decks · Stories · Textbooks) + max-w-wide. 만화는 최상위 `/comics` 로 분리(2026-08-09) |
| `app/(main)/text/[id]/layout.tsx` | 워크스페이스 RSC — v_text_content fetch + chapter context (library_book_id / user_book_group_id 분기) |
| `app/(app)/layout.tsx` | 풀스크린 게임 (WordBlitz / Pirate Quest) — SessionFrame 자동 주입 |
| `app/admin/layout.tsx` | AdminSidebar + 보라 액센트 + reports.status='open' count |
| `app/admin/vocab/layout.tsx` | VCB sub-nav |

---

## 풀스크린 라우트 정책

`isFullScreenRoute(pathname)` (`lib/layout/full-screen-routes.ts`) — AppHeader · CompassRibbon · MobileTabBar 가 공유:

| 페이지 유형 | URL | 상단 메뉴 | FlowNav | SessionFrame |
|---|---|:---:|:---:|:---:|
| 허브 / 메타 | `/hub`, `/text`, `/wordvault`, `/flashcard` 등 | ✅ | ✅ | ❌ |
| 워크스페이스 | `/text/[id]` | ✅ (focus 시 dim) | ✅ | ❌ |
| **게임 play** | `*/play` | ❌ | ❌ | ✅ |
| **Dictation session** | `/dictate/session` | ❌ | ❌ | ✅ |
| **WordVault Browse** | `/wordvault/browse` | ❌ | ❌ | ✅ |
| **(app) 풀스크린** | `/play/wordblitz`, `/play/pirate-quest` | ❌ | ❌ | ✅ ((app) layout 주입) |

---

## 경로 정합 추적 (v06.34 정리됨)

`/library/scripts*` → `/library/books*` redirect 처리:
- `(main)/library/scripts/page.tsx` 가 직접 redirect 함수 호출
- `(main)/library/scripts/[bookId]/page.tsx` 가 동일

이전 mock 데이터 폴더 / 미사용 컴포넌트들은 모두 삭제됨 (v06.34 청소).

### CSAT 탐색 query (2026-09-18)

`/csat/dissect?item=2026-32`는 검토된 문항의 분석 읽기·듣기, `?resume=1`은 기기 내 진행 상태 복원이다. 기존 `?set=` 추천 3문항과 `?formula=` 전이 경로를 유지한다. 잘못된 item은 빈 상태에서 허브 복귀를 제공한다.

CSAT 분석은 `#analysis-context`, `#analysis-evidence`, `#analysis-distractor`, `#analysis-intent`, `#analysis-pattern`에 안정적인 section ID를 제공한다. 최초 진입 때 요청한 section으로 이동하고 재생 중에는 사용자 스크롤을 유지한다.


CSAT 데스크톱 판면(2026-09-18): `/csat`의 기출 구조 비교와 `/csat/dissect?item=...`의 원문·구조도 판면만 폭을 넓힌다. 예측 학습과 `/csat/formulas`의 읽기 폭은 유지한다. 기존 `#analysis-evidence` 등 deep link는 해당 관계를 선택하고 설명 위치로 연결한다.

### everyEn Play 이용 시간 API (2026-12-07)

`POST /api/kids/usage`: 로그인한 보호자의 자녀 이용 시간 영수증 전송. 같은 Origin·JSON·4KB 이하·정확한 필드만 허용하며 응답은 `no-store`다. `begin`은 `{childId, operation:'begin', sessionId}`, `tick`은 `{childId, operation:'tick', sessionId, sequence, active}`. 세션/자녀 ID는 UUID이고 tick 순번은 1~1,000,000의 정수, active는 불리언이다. begin은 `{sessionId,nextSequence}`, tick은 서버 원기록에서 계산한 `KidsTimeBudget`을 반환한다. 시각과 이용 초는 클라이언트에서 받지 않는다. 인증·자녀 소유권·멱등 확인은 everyEn Play 서버 액션과 동일하다. JSON/필드 오류는 400, Origin/저장 거부는 일반화된 403이며 GET 변경은 없다. `KIDS_REWARDS_ENABLED` 기본 OFF.

- `/dev/play-stamp`는 섬 2 첫소리 도장 놀이의 개발 전용 견본이다. 운영에서는 404이며 진도와 보상을 저장하지 않는다.
- `/dev/play-blend`는 섬 3 입구에서 앞소리와 끝소리를 구별하는 소리 잇기 기계 견본이다. 개발 전용이며 운영에서는 404, 진도·보상 저장 없음.
- `/dev/play-rail`은 섬 3의 push·stop·turn 조작 견본이다. 글자로만 지시하며 진도·보상 저장 없음. 운영에서는 404.
- `/dev/play-post`는 섬 4 우편 배달의 받는 친구와 동작을 구별하는 개발 전용 견본이다. 운영에서는 404이며 진도·보상을 저장하지 않는다.
- `/dev/play-castle-room`은 섬 4 성 방 꾸미기 개발 견본이다. 장난감 상자와 가구 배치를 나눠서 연습한다. 운영에서는 404이며 진도·보상을 저장하지 않는다.
- `/dev/play-market-scale`은 섬 4 시장 저울 개발 견본이다. 과일 주문과 콩 세기를 따로 연다. 운영에서는 404이며 진도·보상을 저장하지 않는다.
