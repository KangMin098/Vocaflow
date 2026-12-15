# everyEn Play 네 모습 기준 — 진행 기록

지시: `CLAUDE_CODE_PLAY_MOTTO_INSTRUCTION.md` · 정본: `PLAY_MOTTO_DESIGN.md`.
갈래별 상태 · 정한 것 · 남은 것만 적는다.

## 상태

| 물결 | 갈래 | 상태 |
| --- | --- | --- |
| 1 실사 | R1 기록 · R2 성장 · R3 활동 틀 · R4 코스 · R5 공장 · R6 보호자 | 완료(2026-12-14) |
| 2 뼈대 | L0 공용 계약 → L1~L8 | 완료(2a19544d6) |
| 3 조립·검증 | 승인 ① 적용 · DB 연결(7fc35bb06) · 패드 화면 걷기 · 독립 검토 | 진행 중 |

## 정한 것

(실사 결과가 들어오면 갈래별로 한 줄씩)

## 남은 것

- 섬 3~6 꾸러미 생산, 졸업 평가 화면, 아이 검증 뒤 출발값 조정(지시 §5 범위 밖).

### R6 보호자(완료)
- 주간 리포트 `PlayWeeklyReport.tsx` `weeklyReportRows`(11-28) · 자료 `app/kids/_data/rewards.ts` `period()`(108, 서버 receipt 투영). 네 칸 첫 줄은 `KidsReportPeriod`에 네 수를 더하고 기존 stats 위에 그린다.
- 녹음: IndexedDB `everyen-play-local-voice`(`PlayLocalRecordings.tsx`), 보호자 opt-in·10개 상한, **클립에 activityId 없음** → 저장 시 `activityId`·`word` 를 클립에 더한다.
- 「들었어요」: 음성 없이 작은 확인 표시만 서버로(receipt 쪽) — R1·R2 결과 보고 자리 결정. 확인은 선택(불이익 없음).
- 한 달 모음: 책 id 목록·쓴 문장 출처가 아직 없다 → L6·L5 산출물에서 채운다. 「아직 재지 않아요」 문구 패턴 기존 것 사용.

### R1 기록(완료)
- zod 없음. 응답은 서버가 새로 만든다: `app/kids/actions.ts:88`·`app/kids/_data/offline-server.ts:28` 두 벌 → 공용 함수 하나로 모으고 `independent`·`unseen` 을 더한다. RPC `play_curriculum_write` 는 jsonb 를 그대로 넣어 **마이그레이션 불필요**.
- `independent` 는 서버가 혼자 알 수 없다(다시 듣기·읽어 주기는 클라이언트만 안다) → 클라이언트 값 AND `!assisted`, 모범을 먼저 주는 틀(repeat·trace·chant·노출형)은 서버가 거짓으로 강제.
- `unseen` 은 서버가 정한다: 그 자녀의 이전 receipt 에 겹치는 재료(낱말·이야기 id)가 없을 때. 삽입 전에 한 번 정해 고정.
- 위험: `equalReceipt`(offline-server.ts:34)가 키 5개 정확 일치를 요구 → 옛 5키·새 7키 둘 다 받게 고친다(안 고치면 오프라인 재전송이 409).

### R2 성장(완료)
- `growth.ts` 다섯 단계(`STAGE_AT`, `skillStage`)는 그대로 두고 `independentStair(receipts)` 를 새로 더해 `PlayGrowth.stairs` 로 낸다. 읽기 경로 `word-memory-server.ts:194` 에서 두 필드를 더 읽는다.
- 과제의 계단(섬) 표시가 필요 → 응답에 `stair` 를 함께 저장(서버가 코스 메타에서 채움).
- 듣기·읽기는 새 표 불필요. **말하기·쓰기의 보호자 「들었어요」는 receipt 가 한 번 쓰면 못 고치는 구조라 작은 표가 필요** → 승인 ① 후보 `play_output_confirmations`(음성 없음, 확인 표시만).
- 「준비」 상태(말하기 1, 쓰기 1~2) 신설. 근거 부족은 `measured:false` →「아직 재지 않음」.

### R3 활동 틀(완료)
- 새 kind 마다: `contracts.ts` 유니언 · `registry.tsx` + `expanded()`/`Expanded` 제외 · `isCourseReady` · `activityWords` · `expectedActivityResponse`.
- 재사용: listen-story(BookActivity+PickScene), read-alone(BookActivity 에 mode 추가, 바꾸면 assisted), say-picture(Repeat 녹음+`heardTarget`, 모범은 말한 뒤), say-frame(SpeakCheck+그림 선택+다시 말하기 3장), write-picture(글자 숨긴 letter-tiles — **펜 모드는 인식기 없음 → 이번엔 타일만**), write-frame(sentence-build + 허용 답 여러 개; 서버 채점이 「여러 정답 중 하나」를 받게).
- SpeakCheck 결과는 지금 부모에 안 간다 → `onHeard` 콜백 추가.

### R4 코스(완료)
- 하루 코스는 이미 `book` 활동을 품고 course_id+revision 에 묶인다 → 오늘의 책을 7번째 활동으로 넣으면 섬 1~2 revision 이 깨진다. **코스 완료(`projectCurriculum` → done_today) 뒤 별도 순서**로 둔다(`app/kids/complete`·`complete-view.ts`).
- 시간 예산 `rewards.ts` `projectKidsRewards`(15·30·45). 15분이면 다음 날 코스 앞으로 넘기고, 코스 책 칸처럼 `mayStartFreeActivity` 문에서 면제.
- 적합도: `lib/textfit/coverage.ts` `analyzeTextFit`(PRESCRIPTION_TARGETS 0.95·0.98 = 설계 §8.3) 에 자녀가 배운 낱말(`wordsIntroducedThrough` + 유닛 newWords)을 known 으로 넣는 어댑터.
- 섬 3: 정의만 있고 미발행(`phonics-island.ts`, 레벨 11~15). 섬 1~2 꾸러미 `publish.sql` 도 DB 미적용 상태 — 시범 유닛은 새 꾸러미 파일로.
- 책 읽기 기록이 코스 단위라 오늘의 책은 **책 id 기준 기록 표가 필요** → 승인 ① 후보 `play_book_reads`.

### R5 공장(완료)
- 책 꾸러미 = `play_book_bundles.elements` jsonb(`lib/play-factory/book-bundle.ts`, `checkBookBundle`) → 네 기능 재료는 선택 키로 더한다(DB 변경 없음). `materialReadiness(e) → {central, today, missing}`.
- 레벨 열이 없다 → 이번에는 `elements.level` 에 둔다(DB 변경 없음, 질의는 앱에서 집계).
- 재고 패널 `PlayMaterialInventory` 를 `PlayFactory.tsx` 에, GET `/api/admin/play/shelf?inventory=1`. 도움말 `lib/admin/help/play.ts` 같은 커밋.

## 정한 것(물결 1 결론)
1. 응답 표시 `independent`·`unseen`·`stair` 는 receipt jsonb 에 — 스키마 변경 없음. 서버 응답 생성 두 벌을 공용 함수로 모은다.
2. 승인 ① 묶음 후보 두 표: `play_book_reads`(오늘의 책 고름·읽기·질문 첫 응답·방식) · `play_output_confirmations`(보호자 「들었어요」, 음성 없음). 승인 전에는 포트의 메모리 구현으로 만든다.
3. 쓰기 펜 모드는 인식기가 없어 이번엔 글자 타일만(자유 입력 채점 금지와 일치).
4. 오늘의 책은 코스 밖 별도 순서(섬 1~2 revision 불변).

### L0 공용 계약(완료)
- `lib/play-content/motto.ts`: §1 문구, §4 계단 문장·준비 계단·오르기 출발값, 졸업·적합도·최소 재고 출발값, 책 재료 타입과 `materialReadiness`.
- `components/kids/contracts.ts`: 새 틀 6종(`MottoActivity`) 과 검사기, `KidsAttempt.independent`, 모범 먼저 틀 `MODEL_FIRST_KINDS`, 정답 여러 개 `allowedActivityResponses`. 분석 이벤트 닫힌 열거형에 6종 추가.

### 승인 ①(적용 2026-12-14)
- `20261214120000_play_motto_reads_confirmations.sql` SHA-256 3ea29569…cba6f9 — 사용자 대화 승인 뒤 적용, RLS·권한 사후 확인. 되돌리기 `scripts/db/play-motto/rollback.sql`(DROP, 별도 승인).

### 남은 것(물결 3 기준)
- 시범 코스 질문 소리 전용 녹음, 오늘의 책 사람 검수 질문, 섬별 시작 방식·15분 예산 이월(§5.2), 한 달 모음, 졸업 평가.
- 확인은 activityId 로만 맞춘다(코스 간 같은 id 구분 못 함). 이전 기록 읽기 상한(1만·1천 행).

## 점검 뒤 보완(F1~F5, 2026-12-14 21:00 KST 이후) — `CLAUDE_CODE_PLAY_MOTTO_FOLLOWUP.md`

### 14:25 뒤 만든 것(범위 밖 3건 — 지금 상태로 멈춤)
| 무엇 | 상태 | 검수 |
|---|---|---|
| 졸업 길 미리보기(`PlayGraduationRoute`) | 코드·테스트 완료, 실제 졸업 평가 미연결 | AI 검수 없음 · 사람 검수 없음 |
| 한 달 모음(`monthly-collection`) | 코드·테스트 완료, F2 뒤 실제 꾸러미 목록을 읽음 | AI 검수 없음 · 사람 검수 없음 |
| 섬 3 읽기책 초안 25권(레벨 11~15) | 초안(draft) — 낭독·질문 소리·그림 없음, 적합도 98% 테스트 통과 | 사람 검수 전 · 그림 시트 1~8 은 브라우저 자동 내려받기 허용 대기 |

### F1~F4 커밋
- F1 「처음」 판정 `19ac57d47` — 낱말 = 같은 서울 날짜, 문장 = 본문/소리, 이야기·산출 = 그대로, 못 읽으면 거짓.
- F2 오늘의 책 실제 꾸러미 `031614d22` — approved·level 1~6·`today` 재료·쪽마다 삽화, 섬 1~2 는 `elements.picture_led`. fixture 는 테스트에만.
- F3 첫 일주일 `6e06351ba` — 「처음부터 시작하기」(배치 건너뜀) · 첫날 「오늘 만난 낱말」 · 「1계단 · 씨앗」.
- F4 1번 길 `a5c145c05` — `say-*` 인식기 첫 시도(`heard`). 2번 길 `e26a9ab8e` — 승인 ③ `20261214124023_play_confirm_course_revision`(SHA da67e9d7…, 사용자 승인 뒤 적용, `course_id`·`revision` NULL 허용 + 짝 CHECK, 되돌리기 `scripts/db/play-confirm-course/rollback.sql`). 확인 열쇠 = 코스+개정+활동, 옛 확인은 활동 id.

### 독립 검토(만든 갈래가 아닌 에이전트, 다섯 항목)
- F1 PASS · F4 PASS(heard 는 클라이언트 보고값 — §7.3 1번 길로 수용) · F3 PASS · 회귀 PASS(코스 JSON·contracts·DB·채점·녹음 업로드 무변경).
- F2 부분 PASS → 결함 2건 고침 `196d6eac7`: D1 오늘의 책 정답이 아이 화면 값에 실림(중간) → `withoutAnswers` + 서버 `checkTodayBookAnswer` · D2 「처음부터 시작하기」 확인 없음(낮음) → 확인·취소 단계.
- 타입 오류 1건(꾸러미 테스트 중복 키) `e55d148fd`.

### 실제 저장으로 걸은 길(개발 서버 3000, 개발 학습자 A 계정, 테스트 자녀 「걷기 하나」)
화면 기록: `output/claude-team/play-motto-walk-20261214/`(1180×820 가로 · 820×1180 세로).
1. 보호자 확인 → 프로필 만들기 → 선택 → 홈(「오늘 코스 시작」이 배치로 감).
2. 보호자 안내 「영어가 처음이에요 → 처음부터 시작하기 → 네, 처음부터」 → `play_level_assignments` 1행, 시작 단추가 `/course` 로 바뀜(F3 확인).
3. 섬 1 첫 코스 5활동(듣고 고르기·따라 그리기·첫소리·따라 말하기·그림책) 끝까지 → 완료 화면 「오늘 만난 낱말 2개 sun · moon」(가로·세로).
4. 오늘의 책 칸은 나오지 않음 — 맞는 꾸러미가 없을 때 건너뛰기(F2 확인).
5. 홈 세로: 오늘 3/3 · 나무 씨앗 · 이번 주 1일.

### DB 확인(걷기 뒤)
- 표시가 붙은 응답 행: 0 → **5**(전 계정 처음). 다섯 행 모두 `stair: 1`, 듣기·따라 그리기 `unseen: true`, 같은 날 같은 낱말 첫소리 `unseen: false`(F1 대로).
- **`independent && unseen` 참인 듣기·읽기 행: 0** — 걷기에서 결함 발견: 기존 고르기·글자·문장 틀이 `independent` 를 보내지 않아 늘 거짓(섬 1~2 듣기·읽기가 영영 0). 고침 `cedf13738`(첫 응답은 힌트보다 먼저 → `independent: true`, 서버의 `AND !assisted`·모범 먼저 강제 거짓은 그대로). 고친 뒤 다음 날(서울 날짜) 둘째 코스 `sky-things-v0-02` 를 다시 걸어 **듣기 행 `correct·independent·unseen` 모두 참 1행** 확인(2026-12-15 00:02 KST). 같은 날 같은 낱말 첫소리는 `independent: true · unseen: false`(F1 대로).
- `play_book_reads` 그 자녀 **0행** — 승인된 꾸러미 1개(`b0cfe86a…`)가 level·낭독·질문·쪽 글이 비어 오늘의 책 후보가 아님(재료 부족, EXTERNAL_PENDING).

### 남은 것
- 오늘의 책 재료를 채운 꾸러미 1권 이상(큐레이터) 뒤 `play_book_reads` 확인.
- 세로 홈 「오늘 미션을 다 했어요」 띠가 「레벨 1 사과나무」 글과 겹침(범위 밖 — 기록만).
- 이전 기록 읽기 상한(1만·1천 행) 유지.

### 검사 수치(2026-12-15)
- 타입 검사(`apps/web` 전체 tsc, 힙 8GB): 오류 **7** — `933bece57` 로 11→7. 남은 7건은 Play 밖(playwright iPad 기기 2, 완성 컷 도서 시험 3, 장르 부족 자료 파일 1, 스크립트퀴즈 깊은 형 1).
- 린트(바꾼 파일): 오류 0 · 경고 2(기존 `<img>`).
- 관련 테스트(kids·play-content·components/kids): 218 파일 · **2267 통과** · 실패 0.
- 웹 전체 테스트: 첫 실행 실패 25파일을 다시 돌리니 19파일은 단독 통과(부하). 실제 실패 5건은 `4d8acbb71` 로 고침(묶음 빌드 대역·문구 기대값). 남은 실패 2건은 Play 밖 — 콘텐츠 품질 게이트(실DB 발행세트 드리프트)·도서 공개 경로 Scarlet 접근 단언(도서 영역 작업 중). 전체 총계 한 번에 받기는 PC 부하로 중단(약 1시간 이상).
- 세로 홈 띠 겹침은 `eb8bcb211` 로 고침 — 12-15 세로 820 실제 홈에 띠를 넣어 확인, 겹치는 글자 0(`820-goal-cheer-layout.png`). 다만 오늘 3/3 을 채운 뒤 다시 열었을 때 띠가 60초 안에 뜨지 않았다(하루 한 번 기록은 남음 — 축하 차례 대기열에 밀렸을 수 있음, 원인 미확인).
- 홈 도크 그림 1.7MB→45KB(`76bb14c37`) · 패드 가로·세로 홈·코스의 44px 미만 터치 대상 0 · 걷기 도구 `scripts/play/walk/`.

### 12-15 이어서(다음 단계 30개 중)
- 축하 띠 결함: 「오늘 반응함」 기록을 띠보다 먼저 남겨, 앞선 축하가 차례를 쥔 사이 나무가 다시 그려지면 그날 띠가 영영 안 떴다 → 띠가 뜬 차례에 기록(`0060ab24a`). 주간 목표 축하도 같은 결함 → 같은 방식(`5273dffae`). 회귀 시험 2건(고치기 전 실패 확인). 실제 세로 820 홈에서 띠가 스스로 뜨고 겹침 0 확인. 배지 축하는 기록이 「받은 배지 바닥값」을 겸해 그대로 둔다(축하를 놓쳐도 배지는 받은 것으로 보임).
- 타입 오류 7→5: playwright iPad 프로젝트의 없는 `screen` 옵션 제거(`7ed3a19e1`). 남은 5건은 도서·장르·스크립트퀴즈(Play 밖).
- 콘텐츠 품질 게이트 I5 실패 원인(조사만): 11-12·12-05 발행 세트가 굴절형을 원형으로 묶었다(sacks→sack 등) — 사전에는 5월부터 자체 표제어가 있다. 185행·179세트·21낱말. 고치려면 도서 영역 데이터 변경(승인 필요).
- 첫 주 7일: 개발 시계·DB 날짜 당기기 대신 코스 배정에 시각을 주입한 모의 시험으로 확인(`22a37adf2`) — 날마다 다음 코스 하나·끝내면 그날 닫힘·다섯째 뒤 단원 확인·매일 처음 낱말·열흘 쉬어도 건너뛰거나 쌓이지 않음. 첫날은 12-14 실제 저장 걷기.
- 완료 화면 「오늘 만난 낱말 N개 · 처음 M개」 — 앞선 코스 낱말과 갈라 처음 만난 낱말을 앞에·✦·금테(색만 아님)(`fcc22b70a`). 패드 가로 실화면 「10개 · 처음 8개」.
- 테스트 아이 기록은 다음 걷기용으로 둔다(삭제 안 함).
