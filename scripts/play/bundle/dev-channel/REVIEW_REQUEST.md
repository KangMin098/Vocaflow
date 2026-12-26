# 섬 2(글자 섬) 꾸러미 독립 검수 요청 — `letter-island-release@1`

> 검수자: Claude 가 아닌 판정기. Codex 는 2026-12-27 07:33 초기화 뒤에 쓸 수 있다. main 의 gemini-judge 에는 manifest 를 검수하는 모드가 없어서(그림 판정 `art-intake` · 책 글 대조 `text-picture` · `pick` · `agree` 뿐) 쓰지 않는다.
> 이 파일은 2026-12-25 24차에 만들었다. DB 에는 아무것도 쓰지 않았다.
> **꾸러미 행은 넣으면 영구다.** 불변 트리거가 UPDATE·DELETE 를 막는다. 그래서 이 검수를 통과한 sha 만 넣는다.

## 1. 검수할 것

| 항목 | 값 |
| --- | --- |
| 파일 | `scripts/play/bundle/dev-channel/letter-island-release.manifest.json` |
| manifest sha256(키 정렬 정규 JSON) | `c4808bc09d6f27c811d524b9cae44999e5841fa8a5d7ed469ff056a1e11f525c` |
| 파일 바이트 sha256 | `5d39eacb9503dd96d4e13325a93234eca52e0fffa89e70a823ad9e28f561e815` |
| 내용 | 섬 2개 · 유닛 61 · 코스 305 · 퀴즈 61(305문항) · 낱말 247 |
| 섬 | `sound-island` 소리 섬(유닛 31 · 코스 155 · 퀴즈 31) · `letter-island` 글자 섬(레벨 order 6~10 · 유닛 30 · 코스 150 · 퀴즈 30) |
| 섬 2 첫 코스 | `i2-l06-u1-day-1` rev 1 |

정규 sha 는 객체 키를 정렬하고 공백 없이 JSON 으로 직렬화한 문자열의 sha256 이다. 다시 계산해서 위 값과 같은지 먼저 확인한다.

## 2. 앞선 검수와 달라진 것 — 한 칸

Codex `ai_review` 가 앞서 본 sha 는 `147cac071c23a213ce03733be53fe97de8c0bdbf939e9f0e4485c933dea7cac6` 이다(main 미추적 `scripts/kids/letter-island/review.json` · 다섯 검사 모두 true · 파일 시각 2026-12-13 15:45). 그 sha 와 이번 sha 를 경로마다 비교하면 다른 값은 하나뿐이다.

| 경로 | 앞 | 지금 |
| --- | --- | --- |
| `islands[1].title` | 「소리 섬」 | 「글자 섬」 |

원인: `apps/web/src/lib/play-factory/model.ts` 가 섬 제목을 「소리 섬」으로 고정해 두었다. 이제는 `playIslandTitle(islandId)` 가 고르고, 그 값은 `curriculum-plan.ts` ISLAND_META 와 같다(커밋 `1e1c735b9`).

앞 검수는 이 한 칸 말고는 지금과 바이트까지 같은 내용을 보았다. 그래도 검수는 sha 에 묶이므로 새 sha 로 다시 받는다.

## 3. 섬 1 몫 = 발행본 대조 결과

발행본 `colors-race-01-release@1` 은 지금 운영 채널 `default` 가 가리키는 꾸러미다. 기준 sha 는 `2d278483…b25a2`, 전체 md5 는 `ecee07d0ab0b274c489f5a7b0ea0bdcd` 이다.

대조 방법:
- DB 쪽: 읽기 전용 SELECT 로 키마다 `md5(value::text)` 를 받았다.
- 새 manifest 쪽: 앞부분(units[0..30] · courses[0..154] · quizzes[0..30] · islands[0] · sourceRefs)을 PostgreSQL jsonb 텍스트 규칙으로 직렬화해 md5 를 냈다.

| 부분 | md5 | 결과 |
| --- | --- | --- |
| units | `2fbcf6bd34f257efc9a070cb01c467fc` | 같음 |
| courses | `0cd97da5dc98778b39724cdc25722885` | 같음 |
| quizzes | `1213f7ccb2bdaae174b22fff706092aa` | 같음 |
| islands[0](소리 섬) | `2f8ac9cef5969d765dd86067c28c4c32` | 같음 |
| sourceRefs | `1a80236be5dab46d762fb1e8cb99295a` | 같음 |

보조 확인으로 원소마다 키 정렬 JSON 도 비교했고 모두 같았다.

## 4. 검수자가 볼 것

1. 위 두 sha 를 다시 계산한다.
2. 앞 검수와 같은 다섯 검사(`word_picture` · `audio` · `unique_answers` · `child_safety` · `character_style`)를 섬 2 코스·퀴즈에 대해 본다. 섬 1 몫은 발행본과 같으므로 대조 결과를 확인하는 것으로 족하다.
3. 바뀐 칸 「글자 섬」이 섬 2 내용과 맞는지 본다.
4. 결과를 `scripts/play/bundle/dev-channel/review.json` 에 쓴다. 모양은 `{kind:'ai_review', model:'<claude 아닌 모델>', manifest_sha256:'c4808bc0…', checks:{다섯 개}, notes}` 이다. 판정할 수 없는 검사(예: 이미지를 못 보는 모델의 `word_picture`)는 true 로 적지 않고, 그 사실을 notes 에 쓴다.
5. 그 뒤 release.sql 을 채운다. scratchpad 의 `li/fill-release.cjs` 가 kind·sha·검사·모델이 claude 가 아님을 확인한 뒤에만 쓴다. 채운 파일과 그 sha 를 PLAN.md 표에 넣는다.

## 5. 이 검수로 바뀌지 않는 것

`default` 출시 행 · `colors-race-01-release@1` · 22·23차 SQL 파일(ddl · functions · dev-children · assign-da 와 각 되돌리기)의 sha.
