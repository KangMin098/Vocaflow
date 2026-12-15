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

## 차례 3 — 소리 확인 여덟 가지 (2026-12-15)

- 승인 ② 범위: 영어만 · gemini-3.8-flash-tts(Interactions) · 클립 ~100 · 클립당 3회 · $0.30. 책 「How Do You Sleep?」(`5139e2e2-…`, 11쪽 23문장). 낭독자 Sulafat, 인물 Puck·Leda·Zephyr(대답 차례대로 셋).
- 도구 `scripts/kids/voice/tts-checks.mjs`(`--dry` 계획·금액 · `--judge` 다시 판정 · 다시 돌리면 이어 하기) · 순수 지표 테스트 `__tests__/tts-checks.test.mjs`(6/6). 결과 `scripts/kids/voice/checks/20261215/results.json` + wav 46개(6.9MB).
- **멈춘 까닭: API 키가 Tier 1 — 3.8 flash TTS 분당 10회·하루 100회.** 계획 91클립 중 46개만 만들고 하루 한도에 걸림(429는 소리를 만들지 않아 비용 없음). 확인 2·5·6은 클립 0개, 1·3·8은 일부. **미실행은 FAIL이 아니다 — 아래 「미완」.** 한도가 풀린 뒤(약 3시간 20분) 같은 명령으로 남은 45클립만 만든다(승인 범위 안: 합계 91).
- 실제 비용: 응답 usage의 오디오 출력 3,513토큰 ≈ **$0.032**(받아쓰기 호출 별도·소액).

| # | 확인 | 기계 결과 | 수치 | 「안 되면」 출발값 조치 |
| --- | --- | --- | --- | --- |
| 1 | 같은 낭독자로 들리나 | 미완(13/18) | 낭독자 이야기 문장 12개: 크기 편차 1.04dB(≤2 통과) · 중앙 음높이 편차 2.29반음(≤2 넘음) · 말투 없음 대조 1/5뿐 | 아직 적용 안 함. 높이 편차가 대조와 비슷하면 문장별 연출 유지, 크면 책 한 줄 연출만 |
| 2 | 속삭임·큰 소리 받아 적기 | 미완(0/4) | — | 판정 전까지 속삭임·큰 소리는 틀에 넣지 않는다(섬 3부터라 당장 영향 없음) |
| 3 | 쉼 표시가 쉼을 만드나 | 미완(2/6) | 만든 2개: 표시 4자리 중 4 적중(0.15초 넘는 무음) · 표시를 읽지 않음 | 덩이 끊기는 6/6 판정 전까지 만들지 않는다 |
| 4 | 낭독자→인물 바꿔 잇기 | **PASS**(20/20) | 10쌍 크기 차 평균 1.31dB · 최대 2.23dB(≤3) | 조치 없음(어색함은 사람 듣기) |
| 5 | 수 클립 이어 세기 | 미완(0/20) | — | 판정 전까지 눌러 세기 공용 수 클립을 만들지 않는다 |
| 6 | 같은 철자 다른 소리 | 미완(0/10) | — | 판정 전까지 「이렇게 읽기」 낱말은 모두 사람 듣기 목록 |
| 7 | 질문이 올라가나 | **FAIL**(11/11) | 이야기 질문 끝 상승 ≥1반음 3/11(27%) · 중앙 −2.25반음 · 또렷한 낭독 20% | **질문용 말투를 고친다**: 「How do you…?」 같은 wh-질문은 내림이 자연스러울 수 있어 사람 듣기로 확정. 출발값: wh-질문은 상승 요구 문구를 빼고 「묻는 느낌·끝을 끌어올리지 않아도 됨」, 예/아니오 질문만 상승 요구 |
| 8 | 또렷한 낭독이 충분히 또렷한가 | 미완(21/23) | 21개 모두 받아 적기 일치 · 낱말당 0.50~0.77초, 한 낱말 「Goodnight!」만 1.39초(앞뒤 여백 탓) | 아직 적용 안 함. 한 낱말 클립은 범위 판정에서 빼는 것을 검토 |

- 이야기 낭독 받아 적기: 22/23 일치(1개는 한도로 미생성).

### 남은 사람 일 (파일: `scripts/kids/voice/checks/20261215/`)

- `story-p01s1.wav`~`story-p11s3.wav` 이어 듣기 — 낭독자 문장 사이 목소리가 튀지 않는가(1).
- `story-p01s1.wav` → `story-p01s2.wav`, `story-p02s1` → `story-p02s2`, `story-p03s1` → `story-p03s2` — 낭독자에서 인물(Puck·Leda·Zephyr)로 넘어갈 때 어색하지 않은가(4).
- `story-p01s1.wav`, `story-p06s1.wav`, `story-p11s1.wav`(기계로 가장 크게 내려감) · `story-p07s1.wav`(올라감) — 질문으로 들리는가(7).
- `c3-pause-4.wav`, `c3-pause-5.wav` — 쉼이 덩이 경계에서 자연스러운가(3).
- `clear-p11s2.wav`(Goodnight!) — 너무 끌지 않는가(8).
- 남은 45클립(2·5·6과 1·3·8의 나머지)은 생성 뒤 같은 표를 다시 채운다.

## 차례 4 — W1 낱말 곡선 (2026-12-15)

측정: `node --tls-max-v1.2 scripts/play/ladder/word-curve.mjs`(읽기 전용). 모집단 = `library_books` 중 status published·ready이고 `illustrations[].alt`에 본문이 있는 그림책 **전체 241권**(african_storybook 56 · lets_read 65 · storyweaver 46 · gdl 28 · book_dash 46). 순서는 `lib/play-factory/book-ladder.ts`의 탐욕 순서(앞 책 낱말을 안다고 보고 새 낱말이 가장 적은 책부터). 낱말 = 소문자 철자형(기능어·이름 포함, 원형 묶기 없음). 사전 대조는 철자 그대로 또는 -s/-es/-ies/-ed/-ing를 떼어 `shared_dictionary`(archived 제외)에 있는지. `dictionary_kid_core`는 존재하며 352행.

| 시작 낱말 | 낱말 수 | 누적 새 낱말 10·25·50·100·150·200·241권 | 책별 새 낱말 중앙값(p25–p75, p90, 최대) | ≤8인 책 | ≤12인 책 | 첫 「다리 필요」 |
| --- | --- | --- | --- | --- | --- | --- |
| 없음 | 6,548 | 95 · 287 · 666 · 1,459 · 2,381 · 3,711 · 6,548 | 18 (16–28, 57, 146) | 5 | 14 | 4번째 책 |
| `dictionary_kid_core` 352 | 6,234 | 64 · 221 · 529 · 1,257 · 2,114 · 3,417 · 6,234 | 17 (14–27, 57, 146) | 10 | 45 | 9번째 책 |

- 다시 나오는 낱말: 3권 이상에 나오는 낱말 1,862개 = 낱말의 **28.4%**, 그러나 본문 낱말 출현의 **86%**를 차지한다. 한 권에만 나오는 낱말 3,749개(57%).
- 사전·아이 적합: 전체 6,548 중 사전 2,801(43%) · `kid_safe` 599(9%) · kid_core 439. 3권 이상 1,862 중 사전 836(45%) · `kid_safe` 416(22%) · kid_core 297.
- 출처별 새 낱말 중앙값: book_dash 31 · african_storybook 25 · lets_read 36 · gdl 61 · storyweaver 82. 출처 하나 안에서 세우면 ≤8인 책은 0~2권.

판정(출발값):
- **8개(책당 미리 만나기)**: 맞지 않는다. 앞 책을 다 읽었다고 쳐도 241권 중 8 이하는 5권(kid_core를 알 때 10권). 8은 그대로 두되, 그 수가 「다리 책」 표시가 아니라 「미리 만나기에 줄거리 핵심 8개만 고르고 나머지는 문장·그림으로 만난다」로 쓰여야 한다. 표시 기준으로 쓰면 95% 이상이 「다리 필요」가 된다.
- **12개(하루 상한)**: 책 하나만으로도 넘는 날이 대부분이다(≤12인 책 14권, kid_core 기준 45권). 미리 만나기를 8로 자르면 코스 새 낱말에 4개만 남는다 — 섬 3 이후 코스와 겹치는 날은 책이 코스를 밀어낸다. 상한은 「가르치는 낱말」에만 걸고 문맥 노출 낱말은 세지 않아야 현실적이다.
- **3권(복습 기준)**: 맞다. 3권 이상 낱말이 낱말 수로는 28%지만 본문 출현의 86%라 복습 가치가 몰려 있다. 다만 그 가운데 `kid_safe`는 22%뿐이라 관문 통과(아이 적합 판정)가 가장 큰 병목이다 — 이야기 낱말 첫 묶음은 3권 이상·사전 있음·kid_safe 아님(약 420개)이다.
- 한계: 원형으로 묶지 않아 새 낱말 수가 부풀었다(run/runs/ran 각각). 원형 묶기 뒤 다시 잰다. 1·2단계 구분 필드가 없어 레벨별이 아니라 전체·출처별로 쟀다.

## 차례 4 — W4·W5 (2026-12-15)

- W4 쓰임 판정: 계약 `lib/play-content/storyweaver-usage.ts`(쓰임 넷·상태·섬 구간·출발값·`curation_meta.play_usage` 읽기/합치기·이야기 낱말 관문 판정), 순수 초안 `lib/play-factory/usage-draft.ts`(§3.2 표 + 길이 규칙 + 새 낱말 8 상한 → 초안, 확정, 덮음 판, 승인용 SQL). 화면 `/admin/play/curation?tab=usage`(초안 → 확정 · 덮음 판: 단계별 판정·쓰임·발행 · 섬별 · 낱말 덮음). **드라이런** — 저장은 승인 ④ SQL(`jsonb_set … '{play_usage}'`) 뒤.
- W5: 섬 1~3 초안 영어 검사의 임시 규칙(책 쪽 글 낱말 = 경고 `story_word_unverified`)을 관문 기준으로 교체 — 관문 통과(dictionary_kid_core) 책 낱말만 허용, 책에 있지만 관문 전이면 막음 `story_word_ungated:<w>`. 이끎 파이프라인이 그 책의 관문 통과 낱말을 읽어 넘긴다.
- 남음: StoryWeaver 카탈로그 `word_count` 전부 비어 있음(초안에 `word_count_unknown` 표시) · 새 낱말 수는 W1 곡선/책 사다리 연결 전 수동 입력 · 꾸러미 편집기(GuideEditor)는 관문 낱말을 아직 받지 않아 책 낱말이 관문 전으로 막힘(더 엄격한 쪽).
