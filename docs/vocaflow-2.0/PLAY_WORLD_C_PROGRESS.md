# 움직임 공장 C 진행 기록

## 2026-12-27 · 게시판 4번 답 · 섬 1

어드민 24차에서 안내한 재사용 19문장 모두 확인했다. 재녹음 요청 없음. A의 기존 6편과 검토판·무음판은 보존했다. 아래 순서는 게시판 §4 기준이다.

| 유닛 | 책 ID 앞 8자 | 꾸러미 앞 8자 | 판 | 원화·clear 문장 | 재사용 쪽 |
|---|---|---|---|---|---|
| numbers | 11797e99 | 8e6cef95 | 3 | 6 | 3 |
| animals | 02ddcb49 | dfd4dfa3 | 2 | 7 | 3 |
| breakfast | 4f753288 | cadd01c1 | 2 | 7 | 1 |
| hands-help | ec2cae6b | 2e299f40 | 3 | 6 | 1 |
| colors | accd0950 | e62cd349 | 2 | 7 | 4, 5 |
| feet-go | e1e03e3a | 0e960fb1 | 3 | 6 | 1, 6 |
| sky-things | 09153631 | 08e4491e | 3 | 8 | 1, 2, 5 |
| my-room | a674b938 | 954f1ec1 | 3 | 6 | 1, 3, 4 |
| body-friends | 25a9c84a | 41a90264 | 2 | 7 | 1, 3, 4, 5, 6 |

- 어드민 44261b194의 r23/isl1-story-motion 시간표와 rows, swap-plan, audit-records 및 C 922441f61의 원화 manifest·WebP를 대조했다. 개발 DB에서 읽은 책·꾸러미 UUID·revision·elements_sha256과 narration_v2 문장 ID·쪽·원문·음원 SHA·길이·파일명을 묶어 고정했다. 재실행은 당시 스냅샷 기준이다. 판본 변경 시 새 대조가 필요하다.
- node scripts/play-world-c/audit.mjs 실행 결과 61쪽 원화 pass와 파일 SHA, 61개 clear 클립 GET 및 SHA 일치. 발행 표시가 달라진 6권은 release 전후 해시를 각각 재계산했다. R14 실제 응답 gemini-3.6-flash, 전수 청취·뜻 변경 0, clips_sha 일치. 원화 ai_review와 녹음 기록은 사람 검수가 아니다.

### One, Two, Three · numbers · 선택 시청 검토판 3

섬 1 유닛 3에서 one/two/three를 듣고 같은 물건이 몇 개인지 연결한다. 마지막 한 알과 두 알은 같은 재질이라 수의 차이에 집중할 수 있다. 동명 count-picnic은 제외했다. 등장인물이 없는 책이다. 하늘·바닥, 해·별·손잡이 안쪽을 뺀 컵·모자·달걀을 분리해 접힘축 두 곳과 가림·단면 명암·접촉 그림자를 적용했다. 각 장면은 책 원화로 끝난다. 동작 시작은 낭독에 맞춘 수동 연출 시점이며 단어별 강제 정렬 결과는 아니다.

- 로컬 art-src/game/story-c-numbers/review-v3/numbers.mp4 (SHA-256 cfedddcd6eb91d3457a443dc673cdc7eeeb528f1100bf07b9256fc0f5613e346), scripts/play-world-c/numbers.time.json. 1152×768, 30fps, 900프레임, 영상·오디오 각 30초. 검토판 1의 해 잔상과 달걀 경계, 2의 하늘 반복 무늬를 보정했다. 18프레임 표본 확인. PCM 6개 전체 원본 일치, AAC 복호 후 각 구간 파형 상관 0.9997 이상. 소리 추가 없음.
- 재제작은 전체 빌드와 겹치지 않을 때 node scripts/play-world-c/numbers.mjs review-v4 처럼 새 이름만 쓴다. 영상과 중간 파일은 로컬에만 둔다. 기존 MP4와 타 세션 미커밋물 변경 없음.
- A 확인 사항 — 오늘의 책 ID·꾸러미·판·해시 일치, 첫 독서 전 자발적 선택, 하루 재생 1회 이내, 다른 연출 포함 25% 이하일 때만 제안한다. 모자·컵·별 그림이 실제 질문과 겹친다. 독립 확인이 예정되면 영상 생략, 노출 후 같은 자료는 연습 전용이다. 줄인 동작은 같은 시간표에 완성 쪽만 쓴다. 거절·누락·오류는 책, 중간 종료는 책 또는 홈. 듣기 시간만 넘기고 독서·숙달·보상은 변경하지 않는다.
- node --test scripts/play-world-c/audit.test.mjs 14개 통과. 범위 ESLint no-undef·no-unused-vars 통과. Node·sharp·ffmpeg·Vitest 실행 파일 확인. JS 도구만 변경했다. 앱 등록·실제 수업 일차 연결·기기·아이 반응·실측 M5·독립 영상 판정·권리와 전달 경로 수용은 미확인이다. 다음 후보는 animals다. 그래픽2 신규 요청 없음.
- C 전용 커밋에 도구·시간표·이 기록만 포함한다. main 통합·push·DB 및 Storage 쓰기 없음.
