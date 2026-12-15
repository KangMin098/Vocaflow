# everyEn Play — 어드민 세션 진행 기록

> 지시: `CLAUDE_CODE_PLAY_ADMIN_SESSION_INSTRUCTION.md` · 지도: `PLAY_ADMIN_MASTER_DESIGN.md`.
> 앞선 기록: `PLAY_GUIDE_PACK_PROGRESS.md` · `PROGRESS.md` · `PLAY_TTS_DESIGN.md`(설계) — 그대로 두고 여기서 이어 간다.

## 공식 문서 재확인 — 설계서와 다른 점

(2026-12-15 재확인. ai.google.dev 문서는 aistudio.google.com/docs 로 옮겨졌다)

- **말투 칸은 Interactions API에만 있다**: `POST v1beta/interactions`, `input[].content[].annotations[] = {type:'speech_metadata', style, speaker?}`. `generateContent`에는 같은 칸이 없다. `text`는 그대로 읽는 대본이다.
- 목소리 지정: `generation_config.speech_config: [{voice}]`. 응답은 `steps[].content[]{type:'audio', data, mime_type:'audio/wav'}`.
- 2.5 flash·2.5 pro·3.1 미리보기 TTS: **2026-12-18 종료 예정**("earliest possible"). 대체는 3.8 flash TTS / 3.8 flash-lite TTS.
- 가격(100만 토큰당 오디오 출력): 3.8 flash $9 · 3.8 flash-lite $6 · 2.5 flash $10. **2027-01-01부터 3.8은 2배**($18). Batch는 50% 할인(3.8 flash $4.50). 오디오 1초 = 25토큰.
- 유료 등급 TTS 분당 한도는 공개되지 않았다(AI Studio에서 계정별 확인).
- 설계서와 다른 점: 설계서는 generateContent 안의 `speech_metadata`를 가정했다 → 실제로는 Interactions API로 바꿔야 한다.

## 차례 0 — TTS를 3.8로 (2026-12-15)

- 실측(앞선 세션): 3.8 flash TTS에 말투 지시를 본문과 한 덩어리로 넣으면 **지시문을 소리 내 읽는다**(「Which cat is long?」 → 28초 중 23초가 지시문). 받아쓰기 검사가 지시문을 빼고 요약해 통과시키던 구멍 → 받아쓰기 지시를 「지시처럼 들리는 말까지 전부」로 고침(fix(voice)).
- `systemInstruction`은 3.8에서 400 「Developer instruction is not enabled for this model」.
- 적용: `cast.json`에 `model: gemini-3.8-flash-tts`·`api: interactions` 고정, 배역 넷의 긴 지시문을 `style` 한 줄로. `gemini-tts.mjs`의 자동 모델 고르기를 없애고(`--model`은 시험용) Interactions API로 바꿈. 색인에 클립마다 `model`·`style`·`made`.
- 배역별 기계 비교(배역 4 × 같은 문장 5, 2026-12-15): 3.8은 받아 적기 일치 19/20(남은 1개는 「One, two, three」를 「1 2 3」으로 적은 표기 차이 → 숫자 낱말 정규화로 고침), 평균 길이 model 3.38초·quiz 0.80초·pip 2.12초·cheer 1.63초, 지시문 노출 0. **옛 2.5는 비교 불가**: Interactions API에서 「Speech annotations are not supported」(400) — 말투를 나눠 주는 공식 방식이 3.8에서만 된다. 파일: 스크래치 `cmp/new-*.wav`, `cmp/compare.json`.
- 남은 이끎 클립: 영어 11개는 앞서 2.5로 채움(12-18 전 생성, 3.8로 다시 만들지는 다음 결정). **핍 한국어 13개는 보류** — 사용자가 앞서 한국어 생성을 지시하지 않았다고 지적했고, 이번 실행은 권한 검사에서 막혔다. 사용자 확인 대기.

## 남은 사람 일

- 운영 발행 전: 사람 쪽 주석 확정 · 사람 검수(영어·사실·말투안전, 계정 분리) · 사람 듣기.

## 차례 1 — 계약 판 1 (2026-12-15)

- H1 `loop-check.ts` 판정 8종 분리(d6b9a36e6, 테스트 33) · H2 `dev-release.ts` 개발 발행 표시·판정(1353c4028, 테스트 17, 운영 관문 무변경) · H3 `PLAY_CONTRACT_HANDOFF.md` 판 1 + 견본 꾸러미 3권(556dd3769, 테스트 13).
- 독립 검토(만든 갈래가 아닌 에이전트): 항목 1~5 PASS, vitest 92/92. 지적: ① 운영 읽기 경로(`app/kids/_data/today-book-server.ts:34`)가 아직 `isReadableRelease`를 부르지 않는다 — 앱 세션 소유라 넘김 문서 요청으로 둠. **이 거르기가 연결되기 전에는 DB 꾸러미에 `release:'dev'`를 써서 발행 상태로 올리지 않는다**(차례 2 P3의 선행 조건). ② 숫자 정규화 「twenty-one」→「201」 오탐 → 고침(테스트).
- 넘김 문서 쓰기 도구가 「고침」으로 표시: git 이력에는 이전 판이 없다. 커밋 안 된 초안이 있었다면 덮였을 수 있음 — 앱 세션 확인 필요.

## 차례 2 — 승인 ① (2026-12-15)

- 사용자 승인(대화): 스토리지 버킷 `play-book-audio` 생성 — 공개 읽기, 10MB, 소리 mime 5종, 정책 없음(쓰기는 service_role). 적용·확인 완료(execute_sql, 결과 행 1).
- 되돌리기(삭제 — 따로 승인 필요): `delete from storage.buckets where id='play-book-audio' and not exists (select 1 from storage.objects where bucket_id='play-book-audio');`
- 검수 기록 표·개발 발행 열: 필요 없음(꾸러미 JSON 안). 세 번째 계정: 만들지 않음 — 기존 admin 2·curator 1로 세 역할 분리.
- **사용자 결정: 한국어(핍) 음성은 일단 제외.** 이끎 핍 한국어 13클립은 만들지 않는다. 이후 낭독·낱말 클립도 영어만.
