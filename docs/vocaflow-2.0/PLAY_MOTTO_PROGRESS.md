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
