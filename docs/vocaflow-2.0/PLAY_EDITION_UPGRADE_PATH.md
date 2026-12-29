# 새 판으로 올리는 길 — 섬 1·2 발행 책의 쪽 그림 바꾸기

> 57차(2026-12-28) · 한 장. 섬 1·2 이야기 책의 쪽 그림을 새 그림(예: papercut 새 주인공)으로 바꾸고 싶을 때 따르는 길이다. 코드 근거를 함께 적었다.
> 지금 이 길로 바꾼 섬 1·2 그림은 **없다**(57차는 개발에만 있는 섬 4·5 책만 바꿨다 — [승인 대기열 §21](./PLAY_APPROVAL_QUEUE.md)).

## 1. 무엇이 얼어 있나

- **화면 그림 파일**: `apps/web/public/kids/papercut/story/<이야기 id>/pN.webp` — R24 계약 `art-src/game/runtime-r24.json`(story 쪽 111개 · 파일마다 sha256 · 원본 png sha256)에 묶여 있다.
- **바이트 지킴 시험(R24)**: `apps/web/src/components/kids/papercut/motion/rig/__tests__/reviewed-runtime.test.ts` — R24 파일은 한 바이트만 달라도 실패한다. 표시 표 `reviewed-story-art.generated.json` 만은 늘어날 수 있다(R24 이야기 키 유지 + 모든 쪽 `src` 파일이 있어야 함).
- **표시 연결**: `lib/play-content/reviewed-story-art.ts` 의 `reviewedStoryImage` — 이야기 id · 쪽 번호 · **글이 그대로**일 때만 표시 표의 로컬 그림으로 바꾼다. 정답 값 · 꾸러미 · 영수증은 그대로다(표시 전용).
- **책 꾸러미**: `play_book_bundles` 는 책마다 판 없는 행 하나(`UNIQUE NULLS NOT DISTINCT (book_id, edition_id)`)이고 `play_book_bundle_save` 가 **같은 행을 revision+1 로 고쳐 쓴다** — 옛 revision 은 행으로 남지 않는다(앞 elements 는 백업 파일로만 남는다).
- **관문 결속**: 쪽 해시 `bookPagesSha`(쪽 글 + 그림 주소, `play-factory/open-book-sha.ts`)에 글·그림 대조 판정이 묶인다. 주소가 바뀌면 옛 판정이 낡아 관문(`text_picture` · 혼자 읽기 `usage`)이 닫힌다.
- **코스 판**: 섬 1·2 코스 JSON·`revision` 은 고치지 않는다(PLAY_M7_DECISIONS 「마」). 보호자 확인은 `course_id + revision + activity_id` 로 묶인다(`output-confirmations.ts` · 마이그레이션 `20261214124023`).
- **소리(58차 · §92)**: 섬 1·2 지금 앱 소리의 OpenAI cedar 바꾸기(`voice-openai-g12.json`)는 개발 · 시험 환경(NODE_ENV development · test)에서만 읽힌다(`openaiForEnv`) — 운영의 발행 섬 1 코스는 새 판을 세울 때까지 지금 소리 그대로다.

## 2. 새 판으로 올리는 차례

1. **새 그림 = 새 경로**. 옛 파일을 덮지 않는다. 앞 예: R42 가 두 쪽을 `p7-r42.webp` · `p8-r42.webp` 로 새로 두고 표시 표만 그쪽을 가리켰다. Storage 는 내용 주소 `book-reader-assets/own-stories/<id>/<webp sha256>.webp`(`scripts/play/own-stories/upload-pages.mjs` — `upsert:false`, 이미 있으면 건너뜀).
2. **판 번호를 올린다**. 표시 전용으로 바꿀 때는 새 회차 꼬리(`-rNN`) 파일 + 표시 표 갱신 + 원본 sha 기록(R24 처럼 `runtime-rNN.json`). 꾸러미까지 바꿀 때는 `play_book_editions` 에 새 판(같은 책 · `revision` n+1 · `in_review`)을 올리고, 다른 검수자가 `play_book_edition_review` 로 승인한 뒤 그 `edition_id` 에 새 꾸러미 행을 만든다 — 판마다 행이 따로라 옛 판 행이 그대로 남는다.
3. **판정을 새 쪽 해시에 다시 묶는다**. 쪽마다 새 webp sha 를 직접 본 글·그림 대조(읽어 줄 책은 서로 다른 두 AI — `aiAgreed` · 혼자 읽기는 한 번 — `aiOnce`)를 새 `bookPagesSha` 로 남긴다. 옛 판정은 지우지 않고 곁에 둔다. 도구: `swap-pages-r9.mts --require-sha`(판정 sha ≠ 그림 sha 면 그 쪽은 판정 없음).
4. **옛 판은 남긴다**. 옛 파일 · 옛 Storage 객체 · 옛 판 행을 지우지 않는다(지우기는 따로 승인). 이미 읽은 아이의 기록(`kids_book_reads` · 보호자 확인의 course+revision)은 옛 값을 그대로 가리킨다. 지금 코드에는 아이마다 판을 고정하는 칸이 없다 — 「옛 판 유지」는 옛 것을 지우지 않는 것으로 지킨다.

## 3. 운영 전 확인

- **사람 확인**: 새 쪽 전부를 사람이 본다(AI 판정 · 자동 검사를 사람 확인으로 세지 않는다 — 「마」). 글 · 그림 · 질문 보기 그림이 서로 다른지, 주인공이 같은 모습인지.
- R24 바이트 지킴 시험 + 관문 시험(`open-book-gate` · `reviewed-story-art`) 통과, 표시 표의 모든 `src` 파일이 있음.
- 권리: 그림 생성 출처(모델 · 날짜) 기록, [PLAY_RIGHTS_CHECK_R34](./PLAY_RIGHTS_CHECK_R34.json) 의 그림 줄 확인.
- 개발에서 먼저 연다(`setDevRelease` · release 'dev') → 걷기 확인 → 운영 승인은 사용자 결정.

## 4. 되돌리기

- 표시 전용: 표시 표를 옛 `src` 로 되돌린다(옛 파일이 남아 있으므로 즉시).
- 꾸러미 · 책 행: 백업 파일(앞 `illustrations` · 앞 elements)로 새 revision 을 하나 더 저장한다 — 행을 지우지 않는다. 개발에 열린 책은 `setDevRelease(…, 'release')` 로 관문을 다시 돌려 연다.
- 판: 새 판을 `retired`/반려로 두면 옛 판 행이 그대로 쓰인다. Storage 새 객체는 남겨도 무해(지우려면 따로 승인).
