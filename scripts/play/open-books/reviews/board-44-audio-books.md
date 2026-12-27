# 게시판 40·44 어드민 확인 (2026-12-27)

앱·A·B·C 수신용. 적용·공개 승인 문서가 아니다. 원본 데이터는 자기 worktree에 보존하고 다른 작업자의 파일을 수정하지 않았다. 31·37 중간 기록의 후속 및 정정이다.

## 1. ring·sing 및 15개

- ring: `/kids/media/letter-island/words/ring.wav`, SHA-256 `eff9d26ec262cce01cdfb9ca70f26298f0563d324b9d10a1fbc1faa578807234`, A 작업본에서 파일 해시와 Git 추적을 확인했다. 도입 커밋 `51218d21a`; `scripts/kids/letter-island/media.json`은 영어 단어 `ring`, 로컬 SAPI Microsoft Zira Desktop, rate -2를 지정한다. 생성 스크립트와 manifest는 출처 단서이며 이 바이트의 개별 청취·발행 권리 판정은 아니다. Windows SAPI 산출물의 배포 권리와 별도 판정 기록은 확인되지 않았다. Azure Speech 약관을 SAPI에 적용하지 않는다.
- sing: main `/kids/media/voice-g1/word/sing.wav`, SHA `aab91b643eb0da97a2be5a89ef8bf0d058e19c033fb885b0720c86985b90df9b`, 0.74초, Gemini TTS Sulafat, 요청 `c8bf90dd9b9c8f4d`의 개별 발음 판정 pass·heard_single Sing, 로컬 SHA 일치. main의 `voice-g1-words.json`은 `word/sing`에 이 경로를 등록하지만 해당 WAV는 Git 미추적이다. A `round.ts`는 `/kids/media/letter-island/words/sing.wav`를 만들고 `voiceSrc`는 `swap`만 조회한다. 현재 `voice-g1.json`의 swap은 빈 객체다. 따라서 색인만으로 수업은 이 파일을 받지 못한다. 앱이 검수된 자산을 인수한 뒤 이 정확한 경로를 명시적으로 사용하거나 별도 검증된 swap을 만들어야 한다. 코스와 판의 발행·자격·그림 수용은 별도다.
- 기존 8개(상세 SHA는 `board-37-audio-books.md`)의 바이트와 개별 판정은 일치한다. 외부 공개 사용권을 확인하지 못해 파일 배포·swap 적용 0. name은 특정 이름의 호명 음성이 아니다.
- Google의 [Gemini API 추가 약관](https://ai.google.dev/gemini-api/terms)은 생성물에 대한 Google의 소유권 비주장과 별도로 18세 미만 대상 API Client에서 서비스 사용을 제한한다. 이 프로젝트는 사전 생성 음원을 사용한다. 사전 생성 음원의 별도 재생이 위 조항에 해당하는지 및 실제 계정·계약 적용은 이 문서만으로 확정하지 않는다. 공개·아동 배포 적격성을 확인하기 전 통과로 표시하지 않는다. Microsoft SAPI의 음성 배포 조건도 미확인이다.
- ship·sick은 기존 요청 `1a8e830ca7d2b4e4`, pick·dry·dark는 각 기존 승인 요청이 queued다. hike·fail 및 push는 기존 섬 3 계획 `r28/isl3-audio-plan.json`에 있으나 그 계획은 승인 대기인 7항이며, 현재 대기열 투입이나 생성은 확인되지 않았다. 중복 생성 없음.

## 2. 평가 음원

통합 가지의 섬 3 u1·u4·u5·u6 평가 경로 20개 전부 해당 위치의 로컬 파일 없음. 그래픽의 추가 u4·u5·u6 15개는 u1 5개와 다른 경로이며 낱말 중복을 제거하면 네 유닛 전체 17개다. 현재 낱말 색인 후보와 대기 여부만 확인했으며 평가용 화자 분리·개별 바이트와 권리 검증을 끝낸 것이 아니다.

| 유닛 | 순서대로 낱말 | 기존 단어 클립 후보 | 기존 승인 대기 |
| --- | --- | --- | --- |
| u1 | push, wish, fresh, ship, wash | wish, wash | fresh, ship |
| u4 | hang, strong, morning, sandwich, long | strong, morning, long | 이 검사에서 없음 |
| u5 | check, collect, come, kick, check | check, come, kick | collect |
| u6 | think, track, wash, grandfather, sandwich | think, wash | track |

기존 word 클립과 평가 음성은 ID·경로·화자 계약이 다르다. 후보를 그대로 평가에 붙여 넣지 않는다. 나머지 후보는 다른 ID·책 낭독·기존 계획까지 계속 조사한다. 재생성·대기열 추가 0.

## 3. my-family 4·5쪽 정정

이전 `board-37-audio-books.md`의 '5쪽 통과 이력과 현재 파일의 동일 바이트를 확정하지 못함'은 정정한다. `aside_batch`의 책·문장 ID, request `6a28427fa5bf7a71-t3`, SHA `4bc10c090ba341968e2440efc45432d2f059a52e666665b18cc389ff66d072d3`가 실제 로컬 파일과 일치한다. t3 개별 판정 pass이고 그 후 t4는 실패, t5는 승인된 queued다. 5쪽이 활성 장부 `clips`에 없던 이유는 2026-12-24 책 전체 lane을 interactive로 정하며 batch 자료를 보류 장부로 옮겼기 때문이다(`batch.mjs`의 `applyLanes`, 기록 시각 `2026-12-24T23:17:04.362Z`). 통과 기록을 활성 생산 클립으로 임의 복원하면 한 책 한 lane 계약을 깨므로 현재는 사용 보류다. 4쪽은 활성 장부 SHA `f78423d6f62fc1ce518f0f45b85244729198c63e17db2a9837f66db19fcd4294`와 실제 파일이 일치한다.

DB 판 2는 두 쪽 참조·R14·dev release가 없다. 4쪽과 보류된 5쪽 파일을 자동 등록하거나 영상 음성으로 채우지 않았다. 같은 lane의 적격 5쪽, Storage GET SHA, 전체 6문장 R14, 권리와 계획·승인이 닫힌 뒤만 DB 변경을 검토한다.

## 4. 영상 15편의 책 재조회

개발 DB 조회 결과는 `board-44-books-db.json`. 15권 모두 draft, 14권 dev·clear 95/95, my-family 4/6·release 없음. 14개의 로컬 R14 기록은 서로 다른 실제 응답 모델, 전수·뜻 변경 0, 클립 목록 해시가 현재 값과 일치한다. 이 중 4개는 DB elements SHA 자체가 일치하고 나머지 10개는 발행 표시 `release`를 제거해 계산한 내용 SHA가 일치한다. `narration-audit.ts`는 두 경우를 모두 인정하므로 단순 SHA 불일치를 실패라고 부르지 않는다. `inspect-board44.cjs`의 재계산은 해당 관문 규칙의 대조이며 이번 턴에 95개 실제 파일을 다시 내려받은 검사는 아니다. C는 이전 조회에서 95개 GET·영상 AAC 대조를 기록했다.

15권 카탈로그는 `Vocaflow original (own work)`이나 `copyright_safe_in_kr=false`로 조회된다. 이 필드 하나가 권리 부재를 증명하지는 않지만 original 표기와 원 제작 SQL의 true와 차이가 있다. 원인·현재 제품 관문·원화 및 음성의 별도 배포 권리 확인 전 임의로 true로 고치지 않는다. 15편 전부 영상 독립 판정·공개 권리 미완료, 앱에 공개 허용 0편을 유지한다.

## 5. 독서 후 표현 네 권

개발 DB의 책·꾸러미·현재 SHA·retell 그림 URL을 illustrations 배열과 다시 대조했다. 장면마다 일치 URL 하나씩이다. 아래 쪽은 배열 순서(1부터)이며 `idx` 필드와 같다고 가정하지 않는다. Same Same or Different는 원본 배열 중간의 idx가 건너뛰어 두 수가 다르다.

| 책 | 책 ID | 꾸러미 / 판 | 일치 순서 | DB 표기 권리 |
| --- | --- | --- | --- | --- |
| Everyone Eats | 8709cf4e-468e-4798-84bc-07c4f1a6661e | 4a061fdd-a661-4df8-9ddd-281eac8ac584 / 2 | 2, 8, 12 | CC BY 4.0 |
| Visiting grandmother | 022d4269-e51f-41d3-a3f0-a69b397521ee | 40855012-d29e-490c-a138-ef37ea30d302 / 1 | 3, 11, 18 | CC BY 4.0 |
| Same Same or Different | e80f3e14-cf74-468b-b099-71b92a52f2e2 | 91668585-2e72-4675-8ca9-1363b986f6e7 / 2 | 1, 13, 17 | CC BY 4.0 |
| Whose Voice is This? | 5ca10461-9486-4fc5-8c0d-209a5a0dbea4 | 63623a23-5a4c-4160-9062-8945c48d9e71 / 2 | 2, 6, 10 | CC BY 4.0 |

DB의 CC 표기는 조건 준수·원본 사용허락 및 영상 제작 허용의 독립 증명이 아니다. C의 네 권 표현 시험에서는 세 번째 책의 조각 문형과 네 권의 영어 쓰기 질문이 미확인이다. 장면 순서·말하기와 학습자 단계별 쓰기를 구분하고 실제 완독과 정확한 판이 확인될 때만 C의 수용 조건을 적용한다.

## 6. 적용 현황

DB·Storage 쓰기 0. 14권은 현재 재조회에서 4·5쪽 보정 대상이 아니며 변경하지 않는다. my-family의 승인 가능한 SQL은 필요한 새 음원·권리·R14·원본 Storage 조건이 아직 닫히지 않아 확정하지 않았다. 계획의 이전값·SHA·실행 SQL·복구를 미확정값으로 꾸며 적지 않는다. 완료 후 기존 승인 묶음에 구체 계획을 추가한다. 최초 수업에서 사용할 실제 공급·화면 재생·개발 DB 사후 적용은 미완료다.
